import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { MulterError } from 'multer';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Internal server error';
    let error = 'Internal Server Error';
    let field: string | undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exResponse = exception.getResponse();

      if (typeof exResponse === 'string') {
        message = exResponse;
        error = this.httpStatusToError(status);
      } else if (typeof exResponse === 'object' && exResponse !== null) {
        const r = exResponse as Record<string, any>;
        message = Array.isArray(r.message)
          ? r.message.join('; ')
          : (r.message ?? message);
        // Use the caller-supplied error code if present, otherwise derive from status
        error = r.error ?? this.httpStatusToError(status);
        field = r.field;
      }
    } else if (exception instanceof MulterError) {
      status = HttpStatus.BAD_REQUEST;
      error = 'Bad Request';
      message =
        exception.code === 'LIMIT_FILE_SIZE'
          ? 'File size exceeds the 10 MB limit'
          : `Upload error: ${exception.message}`;
    } else if (exception instanceof Error) {
      this.logger.error(
        `Unhandled error on ${request.method} ${request.url}: ${exception.message}`,
      );
    }

    const body: Record<string, any> = { status, error, message };
    if (field !== undefined) body.field = field;

    response.status(status).json(body);
  }

  private httpStatusToError(status: number): string {
    const map: Record<number, string> = {
      400: 'Bad Request',
      401: 'Unauthorized',
      403: 'Forbidden',
      404: 'Not Found',
      409: 'Conflict',
      422: 'Unprocessable Entity',
      500: 'Internal Server Error',
    };
    return map[status] ?? 'Error';
  }
}
