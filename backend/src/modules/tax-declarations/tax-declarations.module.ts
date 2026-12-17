import { Module } from '@nestjs/common';
import { TaxDeclarationsService } from './tax-declarations.service.js';
import { TaxDeclarationsController } from './tax-declarations.controller.js';
import { PrismaModule } from '../../prisma/prisma.module.js';

@Module({
  imports: [PrismaModule],
  controllers: [TaxDeclarationsController],
  providers: [TaxDeclarationsService],
  exports: [TaxDeclarationsService],
})
export class TaxDeclarationsModule {}
