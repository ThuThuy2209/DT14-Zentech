import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { QuotesService } from './quotes.service.js';
import { CreateQuoteDto } from './dto/create-quote.dto.js';
import { UpdateQuoteDto } from './dto/update-quote.dto.js';
import { FilterQuoteDto } from './dto/filter-quote.dto.js';
import { UpdateQuoteStatusDto } from './dto/update-quote-status.dto.js';
import { ConvertQuoteToContractDto } from './dto/convert-quote-to-contract.dto.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import {
  type AuthenticatedTenantUser,
  requireCompanyId,
} from '../../common/utils/tenant.util.js';

@ApiTags('Quotes')
@Controller('quotes')
export class QuotesController {
  constructor(private readonly quotesService: QuotesService) {}

  /**
   * FR-29: Lấy danh mục dịch vụ mẫu để chọn nhanh khi tạo báo giá
   */
  @ApiOperation({ summary: 'Lấy danh mục dịch vụ mẫu cho báo giá' })
  @Get('services')
  async getServices(@CurrentUser() user: AuthenticatedTenantUser) {
    const data = await this.quotesService.getServices(requireCompanyId(user));
    return {
      success: true,
      message: 'Lấy danh mục dịch vụ mẫu thành công',
      data,
    };
  }

  /**
   * FR-28, FR-30, FR-31: Tạo báo giá mới kèm các hạng mục dịch vụ
   */
  @ApiOperation({ summary: 'Tạo báo giá mới kèm hạng mục dịch vụ' })
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Body() createQuoteDto: CreateQuoteDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.quotesService.create(
      createQuoteDto,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Tạo báo giá mới thành công',
      data,
    };
  }

  /**
   * Lấy danh sách báo giá (tìm kiếm & phân trang)
   */
  @ApiOperation({ summary: 'Lấy danh sách báo giá' })
  @Get()
  async findAll(
    @Query() query: FilterQuoteDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.quotesService.findAll(query, requireCompanyId(user));
    return {
      success: true,
      message: 'Lấy danh sách báo giá thành công',
      data,
    };
  }

  /**
   * FR-33: Xem chi tiết 1 báo giá theo ID
   */
  @ApiOperation({ summary: 'Xem chi tiết 1 báo giá' })
  @Get(':id')
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.quotesService.findOne(id, requireCompanyId(user));
    return {
      success: true,
      message: 'Lấy thông tin chi tiết báo giá thành công',
      data,
    };
  }

  /**
   * FR-37: Xem lịch sử chỉnh sửa và gửi báo giá
   */
  @ApiOperation({ summary: 'Xem lịch sử báo giá' })
  @Get(':id/history')
  async getHistory(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.quotesService.getHistory(id, requireCompanyId(user));
    return {
      success: true,
      message: 'Lấy lịch sử báo giá thành công',
      data,
    };
  }

  /**
   * FR-34: Gửi báo giá cho khách hàng qua email
   */
  @ApiOperation({ summary: 'Gửi email báo giá cho khách hàng' })
  @Post(':id/send')
  @HttpCode(HttpStatus.OK)
  async sendQuote(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.quotesService.sendQuote(
      id,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: `Đã gửi email báo giá thành công tới ${data.recipient}`,
      data,
    };
  }

  /**
   * FR-36 & BR-08, BR-09: Chuyển báo giá thành hợp đồng
   */
  @ApiOperation({ summary: 'Chuyển báo giá thành hợp đồng' })
  @Post(':id/convert-to-contract')
  @HttpCode(HttpStatus.CREATED)
  async convertToContract(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedTenantUser,
    @Body() body?: ConvertQuoteToContractDto,
  ) {
    const data = await this.quotesService.convertToContract(
      id,
      user?.id,
      requireCompanyId(user),
      body,
    );
    return {
      success: true,
      message: `Chuyển báo giá thành Hợp đồng ${data.contractCode} thành công!`,
      data,
    };
  }

  /**
   * FR-32: Cập nhật thông tin báo giá
   */
  @ApiOperation({ summary: 'Cập nhật thông tin báo giá' })
  @Patch(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateQuoteDto: UpdateQuoteDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.quotesService.update(
      id,
      updateQuoteDto,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Cập nhật báo giá thành công',
      data,
    };
  }

  /**
   * FR-35: Cập nhật trạng thái báo giá (DRAFT -> SENT -> ACCEPTED / REJECTED)
   */
  @ApiOperation({ summary: 'Cập nhật trạng thái báo giá' })
  @Patch(':id/status')
  async updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateQuoteStatusDto: UpdateQuoteStatusDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.quotesService.updateStatus(
      id,
      updateQuoteStatusDto,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Cập nhật trạng thái báo giá thành công',
      data,
    };
  }

  /**
   * Xóa báo giá (chỉ xóa được khi chưa lập Hợp đồng)
   */
  @ApiOperation({ summary: 'Xóa báo giá' })
  @Delete(':id')
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const result = await this.quotesService.remove(
      id,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: result.message,
      data: null,
    };
  }
}
