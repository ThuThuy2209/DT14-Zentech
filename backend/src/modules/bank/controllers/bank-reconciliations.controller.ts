import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { BankReconciliationsService } from '../services/bank-reconciliations.service.js';
import { ConfirmReconciliationDto } from '../dto/confirm-reconciliation.dto.js';
import { RejectReconciliationDto } from '../dto/reject-reconciliation.dto.js';
import { FilterReconciliationDto } from '../dto/filter-reconciliation.dto.js';
import { FilterAutoMatchDto } from '../dto/filter-auto-match.dto.js';
import { CurrentUser } from '../../../common/decorators/current-user.decorator.js';
import {
  type AuthenticatedTenantUser,
  requireCompanyId,
} from '../../../common/utils/tenant.util.js';

@ApiTags('Bank Reconciliations')
@Controller('bank-reconciliations')
export class BankReconciliationsController {
  constructor(private readonly service: BankReconciliationsService) {}

  // 1. Quét tự động tất cả giao dịch với hóa đơn bán ra, mua vào, khoản thu chi
  @ApiOperation({
    summary:
      'Quét tự động và đề xuất đối chiếu (hỗ trợ statementId & includeUnmatched)',
  })
  @Get('auto-match')
  async getAutoMatches(
    @Query() query: FilterAutoMatchDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.getAutoMatches(
      requireCompanyId(user),
      query,
    );
    return {
      success: true,
      message: 'Quét tự động và lấy danh sách đề xuất đối chiếu thành công',
      data,
    };
  }

  // 2. Lấy danh sách gợi ý đối chiếu chi tiết cho 1 giao dịch
  @ApiOperation({ summary: 'Lấy danh sách gợi ý đối chiếu cho 1 giao dịch' })
  @Get('suggest/:transactionId')
  async getSuggestions(
    @Param('transactionId', ParseIntPipe) transactionId: number,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.getSuggestions(
      transactionId,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Lấy danh sách gợi ý đối chiếu thành công',
      data,
    };
  }

  // 3. Xác nhận đối chiếu (Gạch nợ hóa đơn, tạo payment, cập nhật trạng thái)
  @ApiOperation({ summary: 'Xác nhận đối chiếu (gạch nợ, tạo payment)' })
  @Post('confirm')
  @HttpCode(HttpStatus.OK)
  async confirm(
    @Body() dto: ConfirmReconciliationDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.confirm(
      dto,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: data.message,
      data: data.reconciliation,
    };
  }

  // 4. Từ chối đề xuất đối chiếu và lưu lịch sử
  @ApiOperation({ summary: 'Từ chối đề xuất đối chiếu và lưu lịch sử' })
  @Post('reject')
  @HttpCode(HttpStatus.OK)
  async reject(
    @Body() dto: RejectReconciliationDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.reject(
      dto,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: data.message,
      data: data.reconciliation,
    };
  }

  // 5. Hủy kết quả đối chiếu (Rollback số tiền công nợ)
  @ApiOperation({ summary: 'Hủy kết quả đối chiếu (rollback)' })
  @Delete(':id')
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.remove(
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

  // 6. Lấy danh sách lịch sử các lần đối chiếu
  @ApiOperation({ summary: 'Lấy danh sách lịch sử đối chiếu' })
  @Get()
  async findAll(
    @Query() query: FilterReconciliationDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.findAll(query, requireCompanyId(user));
    return {
      success: true,
      message: 'Lấy lịch sử đối chiếu thành công',
      data,
    };
  }
}
