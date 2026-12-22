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
import { BankAccountsService } from '../services/bank-accounts.service.js';
import { CreateBankAccountDto } from '../dto/create-bank-account.dto.js';
import { UpdateBankAccountDto } from '../dto/update-bank-account.dto.js';
import { FilterBankAccountDto } from '../dto/filter-bank-account.dto.js';
import { UpdateBankAccountStatusDto } from '../dto/update-status.dto.js';
import { CurrentUser } from '../../../common/decorators/current-user.decorator.js';
import {
  type AuthenticatedTenantUser,
  requireCompanyId,
} from '../../../common/utils/tenant.util.js';

@ApiTags('Bank Accounts')
@Controller('bank-accounts')
export class BankAccountsController {
  constructor(private readonly bankAccountsService: BankAccountsService) {}

  // 1. Thêm tài khoản ngân hàng mới
  @ApiOperation({ summary: 'Thêm tài khoản ngân hàng mới' })
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Body() createDto: CreateBankAccountDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.bankAccountsService.create(
      createDto,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Thêm tài khoản ngân hàng mới thành công',
      data,
    };
  }

  // 2. Lấy danh sách tài khoản ngân hàng (hỗ trợ phân trang, tìm kiếm, lọc status)
  @ApiOperation({ summary: 'Lấy danh sách tài khoản ngân hàng' })
  @Get()
  async findAll(
    @Query() query: FilterBankAccountDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.bankAccountsService.findAll(
      query,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Lấy danh sách tài khoản ngân hàng thành công',
      data,
    };
  }

  // 3. Lấy chi tiết tài khoản ngân hàng
  @ApiOperation({ summary: 'Lấy chi tiết tài khoản ngân hàng' })
  @Get(':id')
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.bankAccountsService.findOne(
      id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Lấy thông tin tài khoản ngân hàng thành công',
      data,
    };
  }

  // 4. Cập nhật thông tin tài khoản ngân hàng
  @ApiOperation({ summary: 'Cập nhật thông tin tài khoản ngân hàng' })
  @Patch(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateDto: UpdateBankAccountDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.bankAccountsService.update(
      id,
      updateDto,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Cập nhật tài khoản ngân hàng thành công',
      data,
    };
  }

  // 5. Ngừng sử dụng hoặc kích hoạt lại tài khoản ngân hàng
  @ApiOperation({ summary: 'Cập nhật trạng thái tài khoản ngân hàng' })
  @Patch(':id/status')
  async updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() statusDto: UpdateBankAccountStatusDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.bankAccountsService.updateStatus(
      id,
      statusDto,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: `Cập nhật trạng thái tài khoản thành ${statusDto.status} thành công`,
      data,
    };
  }

  // 6. Xóa tài khoản ngân hàng (chỉ khi chưa có sao kê)
  @ApiOperation({ summary: 'Xóa tài khoản ngân hàng' })
  @Delete(':id')
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.bankAccountsService.remove(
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
