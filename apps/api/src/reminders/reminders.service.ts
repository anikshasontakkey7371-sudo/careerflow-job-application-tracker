import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';
import { CreateReminderDto } from './dto/reminder.dto';

@Injectable()
export class RemindersService {
  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue('reminders') private readonly remindersQueue: Queue,
  ) {}

  async findAll(userId: string) {
    return this.prisma.reminder.findMany({
      where: { userId },
      include: {
        application: { select: { id: true, companyName: true, roleTitle: true } },
        task: { select: { id: true, title: true } },
      },
      orderBy: { remindAt: 'asc' },
    });
  }

  async create(userId: string, dto: CreateReminderDto) {
    const remindAt = new Date(dto.remindAt);
    if (Number.isNaN(remindAt.getTime())) {
      throw new BadRequestException('Invalid remindAt date');
    }

    const delay = Math.max(0, remindAt.getTime() - Date.now());

    const reminder = await this.prisma.reminder.create({
      data: {
        userId,
        applicationId: dto.applicationId || null,
        taskId: dto.taskId || null,
        title: dto.title.trim(),
        message: dto.message || null,
        remindAt,
      },
      include: {
        application: { select: { id: true, companyName: true, roleTitle: true } },
        task: { select: { id: true, title: true } },
      },
    });

    try {
      const job = await this.remindersQueue.add(
        'send-reminder',
        { reminderId: reminder.id, userId },
        { delay, removeOnComplete: true },
      );

      if (job.id) {
        await this.prisma.reminder.update({
          where: { id: reminder.id },
          data: { bullJobId: String(job.id) },
        });
      }
    } catch {
      // Queue scheduling failed (e.g. Redis offline in unit test); record remains persisted
    }

    return reminder;
  }

  async cancel(userId: string, id: string) {
    const existing = await this.prisma.reminder.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Reminder not found');

    if (existing.bullJobId) {
      try {
        const job = await this.remindersQueue.getJob(existing.bullJobId);
        if (job) await job.remove();
      } catch {
        // Ignore if job already processed
      }
    }

    return this.prisma.reminder.update({
      where: { id },
      data: { status: 'CANCELLED' },
    });
  }

  async remove(userId: string, id: string) {
    await this.cancel(userId, id);
    await this.prisma.reminder.delete({ where: { id } });
    return { deleted: true };
  }
}
