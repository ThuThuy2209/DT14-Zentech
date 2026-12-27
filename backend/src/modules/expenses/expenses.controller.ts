import {
  BadRequestException,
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
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { ExpensesService } from './expenses.service.js';
import { CreateExpenseDto } from './dto/create-expense.dto.js';
import { UpdateExpenseDto } from './dto/update-expense.dto.js';
import { FilterExpenseDto } from './dto/filter-expense.dto.js';
import { FilterCashflowLedgerDto } from './dto/filter-cashflow-ledger.dto.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import {
  type AuthenticatedTenantUser,
  requireCompanyId,
} from '../../common/utils/tenant.util.js';

@ApiTags('Expenses')
@Controller('expenses')
export class ExpensesController {
  constructor(private readonly expensesService: ExpensesService) {}

  @ApiOperation({ summary: 'Ghi nhận khoản chi phí mới' })
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Body() createExpenseDto: CreateExpenseDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.expensesService.create(
      createExpenseDto,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Ghi nhận khoản chi phí thành công',
      data,
    };
  }

  @ApiOperation({ summary: 'Lấy thống kê chi phí' })
  @ApiQuery({
    name: 'year',
    required: false,
    type: Number,
    description: 'Năm thống kê (2000 - 2100), bỏ trống để lấy tất cả',
  })
  @Get('statistics')
  async getStatistics(
    @Query('year') year?: string,
    @CurrentUser() user?: AuthenticatedTenantUser,
  ) {
    let parsedYear: number | undefined;
    if (year !== undefined && year.trim() !== '') {
      parsedYear = Number(year);
      if (
        !Number.isInteger(parsedYear) ||
        parsedYear < 2000 ||
        parsedYear > 2100
      ) {
        throw new BadRequestException(
          'Tham số year phải là số nguyên từ 2000 đến 2100',
        );
      }
    }
    const data = await this.expensesService.getStatistics(
      parsedYear,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Lấy thống kê chi phí thành công',
      data,
    };
  }

  @ApiOperation({ summary: 'Lấy danh sách chi phí (có lọc & phân trang)' })
  @Get()
  async findAll(
    @Query() query: FilterExpenseDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.expensesService.findAll(
      query,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Lấy danh sách chi phí thành công',
      data,
    };
  }

  @ApiOperation({
    summary: 'Lấy Sổ Thu–Chi tổng hợp có phân trang (HĐ bán, HĐ mua đã trả, Khoản chi)',
  })
  @Get('cashflow-ledger')
  async getCashflowLedger(
    @Query() query: FilterCashflowLedgerDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.expensesService.getCashflowLedger(
      query,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Lấy Sổ Thu–Chi tổng hợp thành công',
      data,
    };
  }

  @ApiOperation({ summary: 'Lấy chi tiết khoản chi phí' })
  @Get(':id')
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.expensesService.findOne(id, requireCompanyId(user));
    return {
      success: true,
      message: 'Lấy chi tiết khoản chi phí thành công',
      data,
    };
  }

  @ApiOperation({ summary: 'Cập nhật khoản chi phí' })
  @Patch(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateExpenseDto: UpdateExpenseDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.expensesService.update(
      id,
      updateExpenseDto,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Cập nhật khoản chi phí thành công',
      data,
    };
  }

  @ApiOperation({ summary: 'Xóa khoản chi phí' })
  @Delete(':id')
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.expensesService.remove(
      id,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: data.message,
      data: null,
    };
  }
}
