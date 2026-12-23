import { Module } from '@nestjs/common';
import { ReceivablesService } from './receivables.service.js';
import { ReceivablesController } from './receivables.controller.js';
import { MailerModule } from '../mailer/mailer.module.js';

@Module({
  imports: [MailerModule],
  controllers: [ReceivablesController],
  providers: [ReceivablesService],
  exports: [ReceivablesService],
})
export class ReceivablesModule {}
