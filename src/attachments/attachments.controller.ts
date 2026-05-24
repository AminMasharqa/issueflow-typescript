import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiNotFoundResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AttachmentsService } from './attachments.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { User } from '../entities/user.entity';
import { Attachment } from '../entities/attachment.entity';

const ALLOWED_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'application/pdf',
  'text/plain',
];

@ApiTags('attachments')
@ApiBearerAuth('access-token')
@Controller()
export class AttachmentsController {
  constructor(private readonly attachmentsService: AttachmentsService) {}

  @Post('tickets/:ticketId/attachments')
  @HttpCode(200)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 10 * 1024 * 1024 },
      fileFilter: (_req, file, cb) => {
        if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
          cb(null, true);
        } else {
          cb(
            new BadRequestException(
              `Unsupported MIME type: ${file.mimetype}. Allowed: ${ALLOWED_MIME_TYPES.join(', ')}`,
            ),
            false,
          );
        }
      },
    }),
  )
  @ApiOperation({ summary: 'Upload a file attachment to a ticket' })
  @ApiConsumes('multipart/form-data')
  @ApiParam({ name: 'ticketId', description: 'Ticket UUID', format: 'uuid' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: 'File to upload (png, jpeg, pdf, txt — max 10 MB)',
        },
      },
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Attachment uploaded',
    type: Attachment,
  })
  @ApiResponse({
    status: 400,
    description: 'No file uploaded or unsupported MIME type',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  create(
    @Param('ticketId') ticketId: string,
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: User,
  ) {
    if (!file) throw new BadRequestException('No file uploaded');
    return this.attachmentsService.create(ticketId, file, user.id);
  }

  @Get('tickets/:ticketId/attachments')
  @ApiOperation({ summary: 'List all attachments for a ticket' })
  @ApiParam({ name: 'ticketId', description: 'Ticket UUID', format: 'uuid' })
  @ApiResponse({
    status: 200,
    description: 'Array of attachments with presigned download URLs',
    type: [Attachment],
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  findByTicket(@Param('ticketId') ticketId: string) {
    return this.attachmentsService.findByTicket(ticketId);
  }

  @Delete('tickets/:ticketId/attachments/:attachmentId')
  @HttpCode(200)
  @ApiOperation({ summary: 'Delete an attachment' })
  @ApiParam({ name: 'ticketId', description: 'Ticket UUID', format: 'uuid' })
  @ApiParam({
    name: 'attachmentId',
    description: 'Attachment UUID',
    format: 'uuid',
  })
  @ApiResponse({ status: 200, description: 'Attachment deleted' })
  @ApiNotFoundResponse({ description: 'Attachment not found' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  remove(
    @Param('ticketId') _ticketId: string,
    @Param('attachmentId') attachmentId: string,
    @CurrentUser() user: User,
  ) {
    return this.attachmentsService.remove(attachmentId, user.id);
  }
}
