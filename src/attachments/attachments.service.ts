import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as fs from 'fs';
import { Attachment } from '../entities/attachment.entity';
import { AuditLogService } from '../audit-log/audit-log.service';

const ALLOWED_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'application/pdf',
  'text/plain',
];
const MAX_SIZE_BYTES = 10 * 1024 * 1024;

@Injectable()
export class AttachmentsService {
  constructor(
    @InjectRepository(Attachment)
    private readonly attachmentsRepo: Repository<Attachment>,
    private readonly auditLogService: AuditLogService,
  ) {}

  async create(
    ticketId: string,
    file: Express.Multer.File,
    actorUsername = 'SYSTEM',
  ): Promise<Attachment> {
    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      if (fs.existsSync(file.path)) fs.unlinkSync(file.path);
      throw new BadRequestException(
        `Unsupported MIME type: ${file.mimetype}. Allowed: ${ALLOWED_MIME_TYPES.join(', ')}`,
      );
    }
    if (file.size > MAX_SIZE_BYTES) {
      if (fs.existsSync(file.path)) fs.unlinkSync(file.path);
      throw new BadRequestException('File size exceeds the 10 MB limit');
    }

    const attachment = this.attachmentsRepo.create({
      ticketId,
      filename: file.originalname,
      contentType: file.mimetype,
      sizeBytes: file.size,
      storagePath: file.path,
    });
    const saved = await this.attachmentsRepo.save(attachment);

    await this.auditLogService.log(
      actorUsername,
      'CREATE_ATTACHMENT',
      'ATTACHMENT',
      saved.id,
      { ticketId, filename: saved.filename, contentType: saved.contentType },
    );

    return saved;
  }

  findByTicket(ticketId: string): Promise<Attachment[]> {
    return this.attachmentsRepo.find({ where: { ticketId } });
  }

  async remove(id: string, actorUsername = 'SYSTEM'): Promise<void> {
    const attachment = await this.attachmentsRepo.findOne({ where: { id } });
    if (!attachment) throw new NotFoundException(`Attachment ${id} not found`);

    await this.auditLogService.log(
      actorUsername,
      'DELETE_ATTACHMENT',
      'ATTACHMENT',
      id,
      { ticketId: attachment.ticketId, filename: attachment.filename },
    );

    if (fs.existsSync(attachment.storagePath)) {
      fs.unlinkSync(attachment.storagePath);
    }
    await this.attachmentsRepo.remove(attachment);
  }
}
