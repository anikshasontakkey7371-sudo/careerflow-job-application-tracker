import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { createEvent, EventAttributes } from 'ics';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTaskDto, UpdateTaskDto } from './dto/task.dto';

@Injectable()
export class TasksService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(userId: string, filters?: { completed?: boolean; applicationId?: string }) {
    return this.prisma.task.findMany({
      where: {
        userId,
        ...(filters?.completed !== undefined ? { completed: filters.completed } : {}),
        ...(filters?.applicationId ? { applicationId: filters.applicationId } : {}),
      },
      include: {
        application: {
          select: { id: true, companyName: true, roleTitle: true, stage: true },
        },
      },
      orderBy: [{ completed: 'asc' }, { dueDate: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async findOne(userId: string, id: string) {
    const task = await this.prisma.task.findFirst({
      where: { id, userId },
      include: {
        application: { select: { id: true, companyName: true, roleTitle: true } },
      },
    });
    if (!task) throw new NotFoundException('Task not found');
    return task;
  }

  async create(userId: string, dto: CreateTaskDto) {
    if (dto.applicationId) {
      const app = await this.prisma.application.findFirst({
        where: { id: dto.applicationId, userId },
      });
      if (!app) throw new NotFoundException('Application not found');
    }

    const task = await this.prisma.task.create({
      data: {
        userId,
        applicationId: dto.applicationId || null,
        title: dto.title.trim(),
        description: dto.description || null,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
        priority: dto.priority,
      },
      include: {
        application: { select: { id: true, companyName: true, roleTitle: true } },
      },
    });

    if (task.applicationId) {
      await this.prisma.activity.create({
        data: {
          userId,
          applicationId: task.applicationId,
          action: 'TASK_CREATED',
          description: `Added task: ${task.title}`,
        },
      });
    }

    return task;
  }

  async update(userId: string, id: string, dto: UpdateTaskDto) {
    const existing = await this.findOne(userId, id);

    const completedChanged = dto.completed !== undefined && dto.completed !== existing.completed;
    const completedAt =
      dto.completed === true ? new Date() : dto.completed === false ? null : existing.completedAt;

    const updated = await this.prisma.task.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.applicationId !== undefined ? { applicationId: dto.applicationId || null } : {}),
        ...(dto.dueDate !== undefined
          ? { dueDate: dto.dueDate ? new Date(dto.dueDate) : null }
          : {}),
        ...(dto.priority !== undefined ? { priority: dto.priority } : {}),
        ...(dto.completed !== undefined ? { completed: dto.completed, completedAt } : {}),
      },
      include: {
        application: { select: { id: true, companyName: true, roleTitle: true } },
      },
    });

    if (completedChanged && updated.applicationId) {
      await this.prisma.activity.create({
        data: {
          userId,
          applicationId: updated.applicationId,
          action: updated.completed ? 'TASK_COMPLETED' : 'TASK_REOPENED',
          description: `${updated.completed ? 'Completed' : 'Reopened'} task: ${updated.title}`,
        },
      });
    }

    return updated;
  }

  async remove(userId: string, id: string) {
    await this.findOne(userId, id);
    await this.prisma.task.delete({ where: { id } });
    return { deleted: true };
  }

  async generateIcs(userId: string, id: string): Promise<{ filename: string; content: string }> {
    const task = await this.findOne(userId, id);
    const targetDate = task.dueDate ? new Date(task.dueDate) : new Date(Date.now() + 24 * 60 * 60 * 1000);

    const event: EventAttributes = {
      start: [
        targetDate.getUTCFullYear(),
        targetDate.getUTCMonth() + 1,
        targetDate.getUTCDate(),
        targetDate.getUTCHours(),
        targetDate.getUTCMinutes(),
      ],
      duration: { hours: 1 },
      title: task.application
        ? `${task.title} (${task.application.companyName})`
        : task.title,
      description: task.description || 'Job Application Tracker task reminder',
      status: 'CONFIRMED',
    };

    const { error, value } = createEvent(event);
    if (error || !value) {
      throw new BadRequestException('Failed to generate ICS calendar file');
    }

    return {
      filename: `task-${task.id}.ics`,
      content: value,
    };
  }
}
