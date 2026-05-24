import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  HeadBucketCommand,
  CreateBucketCommand,
} from '@aws-sdk/client-s3';
import { GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

@Injectable()
export class StorageService implements OnModuleInit {
  private readonly logger = new Logger(StorageService.name);
  private readonly s3: S3Client;
  private readonly bucket: string;
  private readonly expiresIn: number;
  /** AWS S3 only — MinIO rejects SSE unless KMS is configured. */
  private readonly useServerSideEncryption: boolean;

  constructor(private readonly config: ConfigService) {
    this.s3 = new S3Client({
      endpoint: config.get<string>('S3_ENDPOINT'),
      region: config.get<string>('S3_REGION', 'us-east-1'),
      credentials: {
        accessKeyId: config.get<string>('S3_ACCESS_KEY'),
        secretAccessKey: config.get<string>('S3_SECRET_KEY'),
      },
      // Required for MinIO path-style URLs; harmless for real AWS
      forcePathStyle: true,
    });
    this.bucket = config.get<string>('S3_BUCKET', 'issueflow-attachments');
    this.expiresIn = parseInt(
      config.get<string>('PRESIGN_EXPIRES_SECONDS', '900'),
      10,
    );
    this.useServerSideEncryption =
      config.get<string>('S3_SSE_ENABLED', 'false') === 'true';
  }

  /** Auto-create the bucket on startup if it doesn't exist yet (dev convenience). */
  async onModuleInit(): Promise<void> {
    try {
      await this.s3.send(new HeadBucketCommand({ Bucket: this.bucket }));
    } catch {
      try {
        await this.s3.send(new CreateBucketCommand({ Bucket: this.bucket }));
        this.logger.log(`Bucket "${this.bucket}" created.`);
      } catch (err) {
        this.logger.warn(
          `Could not create bucket "${this.bucket}": ${(err as Error).message}`,
        );
      }
    }
  }

  /**
   * Upload a buffer to object storage.
   * @param key  Storage key, e.g. `attachments/uuid-filename.pdf`
   */
  async upload(key: string, buffer: Buffer, mimeType: string): Promise<void> {
    await this.s3.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: buffer,
        ContentType: mimeType,
        ...(this.useServerSideEncryption && {
          ServerSideEncryption: 'AES256',
        }),
      }),
    );
  }

  /** Delete an object from storage. */
  async delete(key: string): Promise<void> {
    await this.s3.send(
      new DeleteObjectCommand({ Bucket: this.bucket, Key: key }),
    );
  }

  /**
   * Generate a short-lived presigned GET URL (default 15 min).
   * The bucket stays fully private; clients download directly from S3/MinIO,
   * so the API server is never in the hot path for file bytes.
   */
  async getPresignedUrl(key: string): Promise<string> {
    return getSignedUrl(
      this.s3,
      new GetObjectCommand({ Bucket: this.bucket, Key: key }),
      { expiresIn: this.expiresIn },
    );
  }
}
