import { Module } from '@nestjs/common';
import { ReceivablesService } from './receivables.service.js';
import { ReceivablesController } from './receivables.controller.js';
import { MailerModule } from '../mailer/mailer.module.js';
import { ApprovalsModule } from '../approvals/approvals.module.js';

@Module({
  imports: [MailerModule, ApprovalsModule],
  controllers: [ReceivablesController],
  providers: [ReceivablesService],
  exports: [ReceivablesService],
})
export class ReceivablesModule {}
