import { Module } from '@nestjs/common';
import { LegalsService } from './legals.service.js';
import { LegalsController } from './legals.controller.js';
import { PrismaModule } from '../../prisma/prisma.module.js';

@Module({
  imports: [PrismaModule],
  controllers: [LegalsController],
  providers: [LegalsService],
  exports: [LegalsService],
})
export class LegalsModule {}
