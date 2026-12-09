import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateNoteDto, UpdateNoteDto } from './dto/note.dto';

@Injectable()
export class NotesService {
  constructor(private readonly prisma: PrismaService) {}

  async findByApplication(userId: string, applicationId: string) {
    return this.prisma.note.findMany({
      where: { userId, applicationId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(userId: string, dto: CreateNoteDto) {
    const app = await this.prisma.application.findFirst({
      where: { id: dto.applicationId, userId },
    });
    if (!app) throw new NotFoundException('Application not found');

    const note = await this.prisma.note.create({
      data: {
        userId,
        applicationId: dto.applicationId,
        type: dto.type,
        title: dto.title?.trim() || null,
        content: dto.content,
      },
    });

    await this.prisma.activity.create({
      data: {
        userId,
        applicationId: dto.applicationId,
        action: 'NOTE_ADDED',
        description: `Added ${note.type.toLowerCase().replace('_', ' ')} note${note.title ? `: ${note.title}` : ''}`,
      },
    });

    return note;
  }

  async update(userId: string, id: string, dto: UpdateNoteDto) {
    const existing = await this.prisma.note.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Note not found');

    return this.prisma.note.update({
      where: { id },
      data: {
        ...(dto.type !== undefined ? { type: dto.type } : {}),
        ...(dto.title !== undefined ? { title: dto.title?.trim() || null } : {}),
        ...(dto.content !== undefined ? { content: dto.content } : {}),
      },
    });
  }

  async remove(userId: string, id: string) {
    const existing = await this.prisma.note.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Note not found');
    await this.prisma.note.delete({ where: { id } });
    return { deleted: true };
  }
}
