import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { ApprovalsController } from './approvals.controller.js';
import { ApprovalsService } from './approvals.service.js';
import { SmtpMailerService } from './smtp-mailer.service.js';
import { EmailCryptoUtil } from '../emails/utils/email-crypto.util.js';

@Module({
  imports: [PrismaModule],
  controllers: [ApprovalsController],
  providers: [ApprovalsService, SmtpMailerService, EmailCryptoUtil],
  exports: [ApprovalsService, SmtpMailerService],
})
export class ApprovalsModule {}
