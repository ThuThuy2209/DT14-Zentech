import { Module } from '@nestjs/common';
import { TaxDeclarationsService } from './tax-declarations.service.js';
import { TaxDeclarationsController } from './tax-declarations.controller.js';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { ApprovalsModule } from '../approvals/approvals.module.js';

@Module({
  imports: [PrismaModule, ApprovalsModule],
  controllers: [TaxDeclarationsController],
  providers: [TaxDeclarationsService],
  exports: [TaxDeclarationsService],
})
export class TaxDeclarationsModule {}
