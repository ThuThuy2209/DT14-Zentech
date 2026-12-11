import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { DashboardReportsController } from './dashboard-reports.controller.js';
import { DashboardReportsService } from './dashboard-reports.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [DashboardReportsController],
  providers: [DashboardReportsService],
  exports: [DashboardReportsService],
})
export class DashboardReportsModule {}
