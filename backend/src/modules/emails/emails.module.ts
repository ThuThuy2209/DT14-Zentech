import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { InvoicesModule } from '../invoices/invoices.module.js';
import { EmailsController } from './emails.controller.js';
import { EmailsService } from './emails.service.js';
import { EmailCryptoUtil } from './utils/email-crypto.util.js';
import { ImapClientService } from './imap-client.service.js';

@Module({
  imports: [PrismaModule, InvoicesModule],
  controllers: [EmailsController],
  providers: [EmailsService, EmailCryptoUtil, ImapClientService],
  exports: [EmailsService],
})
export class EmailsModule {}
