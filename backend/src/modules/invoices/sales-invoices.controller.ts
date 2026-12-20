import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBody, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SalesInvoicesService } from './sales-invoices.service.js';
import { CreateSalesInvoiceDto } from './dto/create-sales-invoice.dto.js';
import { UpdateSalesInvoiceDto } from './dto/update-sales-invoice.dto.js';
import { FilterSalesInvoiceDto } from './dto/filter-sales-invoice.dto.js';
import { CreateFromAcceptanceDto } from './dto/create-from-acceptance.dto.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import {
  type AuthenticatedTenantUser,
  requireCompanyId,
} from '../../common/utils/tenant.util.js';

@ApiTags('Sales Invoices')
@Controller('sales-invoices')
export class SalesInvoicesController {
  constructor(private readonly salesInvoicesService: SalesInvoicesService) {}

  /**
   * LẬP HÓA ĐƠN BÁN RA MỚI (FR-65)
   */
  @ApiOperation({ summary: 'Lập hóa đơn bán ra mới' })
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Body() createSalesInvoiceDto: CreateSalesInvoiceDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.salesInvoicesService.create(
      createSalesInvoiceDto,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Lập hóa đơn bán ra thành công',
      data,
    };
  }

  /**
   * XUẤT HÓA ĐƠN BÁN RA TỪ BIÊN BẢN NGHIỆM THU ĐẠT (FR-66, FR-67)
   */
  @ApiOperation({ summary: 'Xuất hóa đơn bán ra từ biên bản nghiệm thu đạt' })
  @Post('from-acceptance/:acceptanceId')
  @HttpCode(HttpStatus.CREATED)
  async createFromAcceptance(
    @Param('acceptanceId', ParseIntPipe) acceptanceId: number,
    @Body() dto: CreateFromAcceptanceDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.salesInvoicesService.createFromAcceptance(
      acceptanceId,
      dto,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Xuất hóa đơn từ biên bản nghiệm thu thành công',
      data,
    };
  }

  /**
   * TRA CỨU & DANH SÁCH HÓA ĐƠN BÁN RA (FR-70)
   */
  @ApiOperation({ summary: 'Tra cứu & danh sách hóa đơn bán ra' })
  @Get()
  async findAll(
    @Query() query: FilterSalesInvoiceDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.salesInvoicesService.findAll(
      query,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Lấy danh sách hóa đơn bán ra thành công',
      data,
    };
  }

  /**
   * XEM CHI TIẾT 1 HÓA ĐƠN BÁN RA (FR-70, FR-71)
   */
  @ApiOperation({ summary: 'Xem chi tiết 1 hóa đơn bán ra' })
  @Get(':id')
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.salesInvoicesService.findOne(
      id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Lấy thông tin chi tiết hóa đơn bán ra thành công',
      data,
    };
  }

  /**
   * CẬP NHẬT HÓA ĐƠN BÁN RA (KHI CÒN LÀ DRAFT)
   */
  @ApiOperation({ summary: 'Cập nhật hóa đơn bán ra (khi còn là DRAFT)' })
  @Patch(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateSalesInvoiceDto: UpdateSalesInvoiceDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.salesInvoicesService.update(
      id,
      updateSalesInvoiceDto,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Cập nhật thông tin hóa đơn bán ra thành công',
      data,
    };
  }

  /**
   * PHÁT HÀNH CHÍNH THỨC HÓA ĐƠN BÁN RA (FR-69)
   */
  @ApiOperation({ summary: 'Phát hành chính thức hóa đơn bán ra' })
  @Post(':id/issue')
  async issue(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.salesInvoicesService.issue(
      id,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Phát hành chính thức hóa đơn thành công',
      data,
    };
  }

  /**
   * HỦY HÓA ĐƠN BÁN RA (FR-69)
   */
  @ApiOperation({ summary: 'Hủy hóa đơn bán ra' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        reason: {
          type: 'string',
          example: 'Khách hàng yêu cầu hủy xuất hóa đơn do sai thông tin',
          description: 'Lý do hủy hóa đơn',
        },
      },
      required: ['reason'],
    },
  })
  @Post(':id/cancel')
  async cancel(
    @Param('id', ParseIntPipe) id: number,
    @Body('reason') reason: string,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.salesInvoicesService.cancel(
      id,
      reason,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Hủy hóa đơn bán ra thành công',
      data,
    };
  }
}
