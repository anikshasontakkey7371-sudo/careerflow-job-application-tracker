import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { RemindersController } from './reminders.controller';
import { RemindersService } from './reminders.service';
import { RemindersProcessor } from './reminders.processor';

@Module({
  imports: [BullModule.registerQueue({ name: 'reminders' })],
  controllers: [RemindersController],
  providers: [RemindersService, RemindersProcessor],
  exports: [RemindersService],
})
export class RemindersModule {}
