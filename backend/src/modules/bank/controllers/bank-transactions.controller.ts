import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { BankTransactionsService } from '../services/bank-transactions.service.js';
import { FilterTransactionDto } from '../dto/filter-transaction.dto.js';
import { CurrentUser } from '../../../common/decorators/current-user.decorator.js';
import {
  type AuthenticatedTenantUser,
  requireCompanyId,
} from '../../../common/utils/tenant.util.js';

@ApiTags('Bank Transactions')
@Controller('bank-transactions')
export class BankTransactionsController {
  constructor(private readonly service: BankTransactionsService) {}

  // 1. Lấy danh sách giao dịch ngân hàng
  @ApiOperation({ summary: 'Lấy danh sách giao dịch ngân hàng' })
  @Get()
  async findAll(
    @Query() query: FilterTransactionDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.findAll(query, requireCompanyId(user));
    return {
      success: true,
      message: 'Lấy danh sách giao dịch ngân hàng thành công',
      data,
    };
  }

  // 2. Lấy chi tiết 1 giao dịch ngân hàng
  @ApiOperation({ summary: 'Lấy chi tiết 1 giao dịch ngân hàng' })
  @Get(':id')
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.findOne(id, requireCompanyId(user));
    return {
      success: true,
      message: 'Lấy chi tiết giao dịch ngân hàng thành công',
      data,
    };
  }
}
