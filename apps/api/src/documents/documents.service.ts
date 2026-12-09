import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { DocumentType } from '@prisma/client';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { UploadDocumentDto } from './dto/document.dto';

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'image/png',
  'image/jpeg',
]);

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

@Injectable()
export class DocumentsService implements OnModuleInit {
  private readonly logger = new Logger(DocumentsService.name);
  private readonly s3: S3Client;
  private readonly bucket: string;

  constructor(private readonly prisma: PrismaService) {
    this.bucket = process.env.S3_BUCKET || 'job-tracker-docs';
    this.s3 = new S3Client({
      region: process.env.S3_REGION || 'us-east-1',
      endpoint: process.env.S3_ENDPOINT || 'http://localhost:9000',
      forcePathStyle: process.env.S3_FORCE_PATH_STYLE !== 'false',
      credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY || 'minioadmin',
        secretAccessKey: process.env.S3_SECRET_KEY || 'minioadmin',
      },
    });
  }

  async onModuleInit() {
    try {
      await this.s3.send(new HeadBucketCommand({ Bucket: this.bucket }));
    } catch {
      try {
        await this.s3.send(new CreateBucketCommand({ Bucket: this.bucket }));
        this.logger.log(`Created S3 bucket: ${this.bucket}`);
      } catch (err) {
        this.logger.warn(
          `S3/MinIO bucket check skipped (ensure MinIO is running for file uploads): ${(err as Error).message}`,
        );
      }
    }
  }

  async findAll(userId: string, applicationId?: string) {
    return this.prisma.document.findMany({
      where: {
        userId,
        ...(applicationId ? { applicationId } : {}),
      },
      include: {
        application: { select: { id: true, companyName: true, roleTitle: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async upload(
    userId: string,
    file: Express.Multer.File,
    dto: UploadDocumentDto,
  ) {
    if (!file) {
      throw new BadRequestException('File is required');
    }
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      throw new BadRequestException(
        'Unsupported file type. Allowed: PDF, DOC, DOCX, TXT, PNG, JPG',
      );
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      throw new BadRequestException('File exceeds maximum size of 10 MB');
    }

    if (dto.applicationId) {
      const app = await this.prisma.application.findFirst({
        where: { id: dto.applicationId, userId },
      });
      if (!app) throw new NotFoundException('Application not found');
    }

    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storageKey = `${userId}/${crypto.randomUUID()}-${safeName}`;

    await this.s3.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: storageKey,
        Body: file.buffer,
        ContentType: file.mimetype,
      }),
    );

    const extractedText =
      file.mimetype === 'text/plain' ? file.buffer.toString('utf-8').slice(0, 50000) : null;

    const doc = await this.prisma.document.create({
      data: {
        userId,
        applicationId: dto.applicationId || null,
        title: dto.title?.trim() || file.originalname,
        type: dto.type || DocumentType.RESUME,
        fileName: file.originalname,
        mimeType: file.mimetype,
        fileSize: file.size,
        storageKey,
        extractedText,
      },
      include: {
        application: { select: { id: true, companyName: true, roleTitle: true } },
      },
    });

    if (doc.applicationId) {
      await this.prisma.activity.create({
        data: {
          userId,
          applicationId: doc.applicationId,
          action: 'DOCUMENT_UPLOADED',
          description: `Uploaded ${doc.type.toLowerCase().replace('_', ' ')}: ${doc.title}`,
        },
      });
    }

    return doc;
  }

  async getDownloadUrl(userId: string, id: string) {
    const doc = await this.prisma.document.findFirst({ where: { id, userId } });
    if (!doc) throw new NotFoundException('Document not found');

    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: doc.storageKey,
      ResponseContentDisposition: `attachment; filename="${doc.fileName}"`,
    });

    const url = await getSignedUrl(this.s3, command, { expiresIn: 300 });
    return { url, fileName: doc.fileName };
  }

  async remove(userId: string, id: string) {
    const doc = await this.prisma.document.findFirst({ where: { id, userId } });
    if (!doc) throw new NotFoundException('Document not found');

    try {
      await this.s3.send(
        new DeleteObjectCommand({
          Bucket: this.bucket,
          Key: doc.storageKey,
        }),
      );
    } catch (err) {
      this.logger.warn(`Failed to delete S3 object ${doc.storageKey}: ${(err as Error).message}`);
    }

    await this.prisma.document.delete({ where: { id } });
    return { deleted: true };
  }
}
