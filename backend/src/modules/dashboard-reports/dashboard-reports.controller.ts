import { Controller, Get, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import {
  type AuthenticatedTenantUser,
  requireCompanyId,
} from '../../common/utils/tenant.util.js';
import { DashboardReportsService } from './dashboard-reports.service.js';
import { FilterReportDto } from './dto/filter-report.dto.js';
import { ExportReportDto } from './dto/export-report.dto.js';
import { WeeklySummaryDto } from './dto/weekly-summary.dto.js';

@ApiTags('Dashboard & Reports')
@Controller('dashboard-reports')
export class DashboardReportsController {
  constructor(private readonly service: DashboardReportsService) {}

  @ApiOperation({
    summary:
      'Dashboard tổng quan chỉ số tài chính, hóa đơn, công nợ, hợp đồng và nghĩa vụ pháp lý',
  })
  @Get('overview')
  async getOverview(
    @Query() query: FilterReportDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.getOverview(
      query,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Lấy số liệu Dashboard tổng quan thành công',
      data,
    };
  }

  @ApiOperation({
    summary:
      'Báo cáo thống kê hóa đơn bán ra và mua vào (hỗ trợ lọc thời gian, khách hàng, trạng thái)',
  })
  @Get('invoices')
  async getInvoicesReport(
    @Query() query: FilterReportDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.getInvoicesReport(
      query,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: data.hasData
        ? 'Lấy báo cáo hóa đơn thành công'
        : 'Không có dữ liệu hóa đơn trong khoảng thời gian hoặc điều kiện đã chọn',
      data,
    };
  }

  @ApiOperation({
    summary:
      'Báo cáo công nợ phải thu (tổng phải thu, đã thu, còn nợ, quá hạn)',
  })
  @Get('receivables')
  async getReceivablesReport(
    @Query() query: FilterReportDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.getReceivablesReport(
      query,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: data.hasData
        ? 'Lấy báo cáo công nợ thành công'
        : 'Không có dữ liệu công nợ trong khoảng thời gian hoặc điều kiện đã chọn',
      data,
    };
  }

  @ApiOperation({
    summary: 'Báo cáo hợp đồng theo trạng thái và giá trị',
  })
  @Get('contracts')
  async getContractsReport(
    @Query() query: FilterReportDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.getContractsReport(
      query,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: data.hasData
        ? 'Lấy báo cáo hợp đồng thành công'
        : 'Không có dữ liệu hợp đồng trong khoảng thời gian hoặc điều kiện đã chọn',
      data,
    };
  }

  @ApiOperation({
    summary:
      'Báo cáo nghĩa vụ pháp lý (quá hạn, sắp đến hạn, cần xác minh, hoàn thành)',
  })
  @Get('legal-obligations')
  async getLegalObligationsReport(
    @Query() query: FilterReportDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.getLegalObligationsReport(
      query,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: data.hasData
        ? 'Lấy báo cáo nghĩa vụ pháp lý thành công'
        : 'Không có dữ liệu nghĩa vụ pháp lý trong khoảng thời gian hoặc điều kiện đã chọn',
      data,
    };
  }

  @ApiOperation({
    summary:
      'Tóm tắt tình hình tài chính tuần bằng AI (Virtual CFO) kèm cảnh báo rủi ro và đề xuất hành động',
  })
  @Get('weekly-summary')
  async getWeeklySummary(
    @Query() query: WeeklySummaryDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.getWeeklySummary(
      query,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message:
        data.source === 'AI_SERVICE'
          ? 'Tạo tóm tắt tài chính tuần bằng AI thành công'
          : 'Đã tổng hợp tóm tắt tài chính tuần từ dữ liệu hệ thống (AI Service tạm thời ngoại tuyến)',
      data,
    };
  }

  @ApiOperation({
    summary:
      'Xuất báo cáo tổng hợp / hóa đơn / công nợ / hợp đồng / nghĩa vụ pháp lý ra file Excel (.xlsx)',
  })
  @ApiResponse({
    status: 200,
    description: 'Xuất file Excel thành công (.xlsx)',
    schema: {
      type: 'string',
      format: 'binary',
    },
  })
  @Get('export')
  async exportExcel(
    @Query() query: ExportReportDto,
    @CurrentUser() user: AuthenticatedTenantUser,
    @Res() res: Response,
  ) {
    const { buffer, filename } = await this.service.exportExcel(
      query,
      user?.id,
      requireCompanyId(user),
    );
    //Khai báo loại dữ liệu (MIME type) chuẩn của file Microsoft Excel (.xlsx)
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.end(buffer);
  }
}
