import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as fs from 'fs';
import { Attachment } from '../entities/attachment.entity';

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
  ) {}

  async create(
    ticketId: string,
    file: Express.Multer.File,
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
    return this.attachmentsRepo.save(attachment);
  }

  findByTicket(ticketId: string): Promise<Attachment[]> {
    return this.attachmentsRepo.find({ where: { ticketId } });
  }

  async remove(id: string): Promise<void> {
    const attachment = await this.attachmentsRepo.findOne({ where: { id } });
    if (!attachment) throw new NotFoundException(`Attachment ${id} not found`);

    if (fs.existsSync(attachment.storagePath)) {
      fs.unlinkSync(attachment.storagePath);
    }
    await this.attachmentsRepo.remove(attachment);
  }
}
