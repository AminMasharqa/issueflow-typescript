import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { randomUUID } from 'crypto';
import { Attachment } from '../entities/attachment.entity';
import { Ticket } from '../entities/ticket.entity';
import { AuditLogService } from '../audit-log/audit-log.service';
import { StorageService } from '../storage/storage.service';

/** Maximum allowed upload size: 10 MiB. Enforced here (service layer) and at
 *  the transport layer via multer so neither layer can be bypassed alone. */
export const MAX_FILE_SIZE = 10 * 1024 * 1024;

const ALLOWED_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'application/pdf',
  'text/plain',
];

// Magic bytes signatures for file type verification
const MAGIC_BYTES: Record<string, Uint8Array[]> = {
  'image/png': [new Uint8Array([0x89, 0x50, 0x4e, 0x47])],
  'image/jpeg': [
    new Uint8Array([0xff, 0xd8, 0xff, 0xe0]),
    new Uint8Array([0xff, 0xd8, 0xff, 0xe1]),
    new Uint8Array([0xff, 0xd8, 0xff, 0xee]),
  ],
  'application/pdf': [new Uint8Array([0x25, 0x50, 0x44, 0x46])], // %PDF
};

@Injectable()
export class AttachmentsService {
  private readonly logger = new Logger(AttachmentsService.name);

  constructor(
    @InjectRepository(Attachment)
    private readonly attachmentsRepo: Repository<Attachment>,
    @InjectRepository(Ticket)
    private readonly ticketsRepo: Repository<Ticket>,
    private readonly auditLogService: AuditLogService,
    private readonly storageService: StorageService,
  ) {}

  /**
   * Verify that the file buffer starts with one of the expected magic bytes for the declared MIME type.
   */
  private validateMagicBytes(buffer: Buffer, mimeType: string): boolean {
    // text/plain has no fixed magic bytes — just allow it
    if (mimeType === 'text/plain') return true;

    const signatures = MAGIC_BYTES[mimeType];
    if (!signatures) return true; // Unknown MIME, assume valid

    for (const sig of signatures) {
      if (buffer.length >= sig.length) {
        let match = true;
        for (let i = 0; i < sig.length; i++) {
          if (buffer[i] !== sig[i]) {
            match = false;
            break;
          }
        }
        if (match) return true;
      }
    }
    return false;
  }

  async create(
    ticketId: string,
    file: Express.Multer.File,
    actorId: string | null = null,
  ): Promise<Attachment> {
    // Step 0: Validate ticket existence
    const ticket = await this.ticketsRepo.findOne({ where: { id: ticketId } });
    if (!ticket) throw new NotFoundException(`Ticket ${ticketId} not found`);

    // Step 1: Validate file size (defense-in-depth: multer also enforces this)
    if (file.size > MAX_FILE_SIZE) {
      throw new BadRequestException(
        `File too large. Maximum allowed size is ${MAX_FILE_SIZE} bytes`,
      );
    }

    // Step 2: Validate MIME type from request
    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      throw new BadRequestException(
        `Unsupported MIME type: ${file.mimetype}. Allowed: ${ALLOWED_MIME_TYPES.join(', ')}`,
      );
    }

    // Step 3: Magic bytes validation — verify actual file signature matches declared MIME
    if (!this.validateMagicBytes(file.buffer, file.mimetype)) {
      throw new BadRequestException(
        `File content does not match declared MIME type: ${file.mimetype}`,
      );
    }

    // Step 4: Generate S3 key
    const s3Key = `attachments/${randomUUID()}-${file.originalname}`;

    // Step 5: Upload to MinIO/S3
    await this.storageService.upload(s3Key, file.buffer, file.mimetype);

    // Step 6: Save metadata to DB (no file content, only reference)
    const attachment = this.attachmentsRepo.create({
      ticketId,
      filename: file.originalname,
      contentType: file.mimetype,
      sizeBytes: file.size,
      s3Key,
    });
    const saved = await this.attachmentsRepo.save(attachment);

    // Generate presigned URL for immediate response
    saved.downloadUrl = await this.storageService.getPresignedUrl(s3Key);

    await this.auditLogService.log(
      actorId,
      'CREATE_ATTACHMENT',
      'ATTACHMENT',
      saved.id,
      { ticketId, filename: saved.filename, contentType: saved.contentType },
    );

    return saved;
  }

  async findByTicket(ticketId: string): Promise<Attachment[]> {
    const attachments = await this.attachmentsRepo.find({
      where: { ticketId },
    });
    // Enrich each attachment with a presigned download URL
    await Promise.all(
      attachments.map(async (att) => {
        att.downloadUrl = await this.storageService.getPresignedUrl(att.s3Key);
      }),
    );
    return attachments;
  }

  async remove(id: string, actorId: string | null = null): Promise<void> {
    const attachment = await this.attachmentsRepo.findOne({ where: { id } });
    if (!attachment) throw new NotFoundException(`Attachment ${id} not found`);

    await this.auditLogService.log(
      actorId,
      'DELETE_ATTACHMENT',
      'ATTACHMENT',
      id,
      { ticketId: attachment.ticketId, filename: attachment.filename },
    );

    // Delete from storage first, then DB
    await this.storageService.delete(attachment.s3Key);
    await this.attachmentsRepo.remove(attachment);
  }
}
