import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { InvoicesModule } from '../invoices/invoices.module.js';
import { EmailsController } from './emails.controller.js';
import { EmailsService } from './emails.service.js';
import { ImapClientService } from './imap-client.service.js';
import { MailerModule } from '../mailer/mailer.module.js';

@Module({
  imports: [PrismaModule, InvoicesModule, MailerModule],
  controllers: [EmailsController],
  providers: [EmailsService, ImapClientService],
  exports: [EmailsService],
})
export class EmailsModule {}
