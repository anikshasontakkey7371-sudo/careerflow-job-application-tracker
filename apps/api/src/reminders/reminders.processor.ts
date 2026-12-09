import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';

@Processor('reminders')
export class RemindersProcessor extends WorkerHost {
  private readonly logger = new Logger(RemindersProcessor.name);

  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async process(job: Job<{ reminderId: string; userId: string }>) {
    const { reminderId, userId } = job.data;
    const reminder = await this.prisma.reminder.findUnique({ where: { id: reminderId } });

    if (!reminder || reminder.status !== 'SCHEDULED') {
      return;
    }

    await this.prisma.reminder.update({
      where: { id: reminderId },
      data: {
        status: 'SENT',
        sentAt: new Date(),
      },
    });

    await this.prisma.activity.create({
      data: {
        userId,
        applicationId: reminder.applicationId,
        action: 'REMINDER_TRIGGERED',
        description: `Reminder due: ${reminder.title}`,
      },
    });

    this.logger.log(`Processed reminder ${reminderId} for user ${userId}`);
  }
}
