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
import { LegalsService } from './legals.service.js';
import {
  CreateLegalObligationDto,
  CreateObligationPeriodDto,
} from './dto/create-legal-obligation.dto.js';
import { FilterLegalObligationDto } from './dto/filter-legal-obligation.dto.js';
import { CompleteObligationPeriodDto } from './dto/complete-obligation-period.dto.js';
import { UpdateLegalObligationDto } from './dto/update-legal-obligation.dto.js';
import { UpdateObligationPeriodDto } from './dto/update-obligation-period.dto.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import {
  type AuthenticatedTenantUser,
  requireCompanyId,
} from '../../common/utils/tenant.util.js';

@ApiTags('Legal Obligations')
@Controller('legal-obligations')
export class LegalsController {
  constructor(private readonly service: LegalsService) {}

  @ApiOperation({ summary: 'Lấy danh mục loại nghĩa vụ pháp lý' })
  @Get('types')
  async getTypes() {
    const data = await this.service.getTypes();
    return {
      success: true,
      message: 'Lấy danh sách loại nghĩa vụ pháp lý thành công',
      data,
    };
  }

  @ApiOperation({
    summary:
      'Lấy lịch các kỳ thực hiện nghĩa vụ pháp lý (có tính quá hạn / sắp đến hạn)',
  })
  @Get('periods')
  async getPeriods(
    @Query() query: FilterLegalObligationDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.getPeriods(query, requireCompanyId(user));
    return {
      success: true,
      message: 'Lấy danh sách kỳ nghĩa vụ pháp lý thành công',
      data,
    };
  }

  @ApiOperation({ summary: 'Lấy danh sách nghĩa vụ pháp lý kèm các kỳ' })
  @Get()
  async findAll(
    @Query() query: FilterLegalObligationDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.findAll(query, requireCompanyId(user));
    return {
      success: true,
      message: 'Lấy danh sách nghĩa vụ pháp lý thành công',
      data,
    };
  }

  @ApiOperation({
    summary: 'Tạo mới nghĩa vụ pháp lý (tùy chọn kèm kỳ đầu tiên)',
  })
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Body() dto: CreateLegalObligationDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.create(
      dto,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Tạo nghĩa vụ pháp lý thành công',
      data,
    };
  }

  @ApiOperation({
    summary:
      'Cập nhật nghĩa vụ pháp lý (căn cứ pháp lý, tính áp dụng, trạng thái)',
  })
  @Patch(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateLegalObligationDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.update(
      id,
      dto,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Cập nhật nghĩa vụ pháp lý thành công',
      data,
    };
  }

  @ApiOperation({ summary: 'Thêm kỳ thực hiện mới cho một nghĩa vụ pháp lý' })
  @Post(':id/periods')
  @HttpCode(HttpStatus.CREATED)
  async addPeriod(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateObligationPeriodDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.addPeriod(
      id,
      dto,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Thêm kỳ nghĩa vụ pháp lý thành công',
      data,
    };
  }

  @ApiOperation({
    summary:
      'Cập nhật kỳ thực hiện (thay đổi hạn, lưu trạng thái đang thực hiện/không áp dụng)',
  })
  @Patch('periods/:periodId')
  async updatePeriod(
    @Param('periodId', ParseIntPipe) periodId: number,
    @Body() dto: UpdateObligationPeriodDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.updatePeriod(
      periodId,
      dto,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Cập nhật kỳ nghĩa vụ pháp lý thành công',
      data,
    };
  }

  @ApiOperation({
    summary:
      'Đánh dấu hoàn thành kỳ nghĩa vụ pháp lý và gắn tài liệu bằng chứng',
  })
  @Patch('periods/:periodId/complete')
  async completePeriod(
    @Param('periodId', ParseIntPipe) periodId: number,
    @Body() dto: CompleteObligationPeriodDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.completePeriod(
      periodId,
      dto,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Cập nhật hoàn thành nghĩa vụ pháp lý thành công',
      data,
    };
  }

  @ApiOperation({ summary: 'Xóa một kỳ thực hiện nghĩa vụ pháp lý' })
  @Delete('periods/:periodId')
  async removePeriod(
    @Param('periodId', ParseIntPipe) periodId: number,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.removePeriod(
      periodId,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Xóa kỳ nghĩa vụ pháp lý thành công',
      data,
    };
  }

  @ApiOperation({
    summary: 'Xóa nghĩa vụ pháp lý (kèm toàn bộ các kỳ thực hiện)',
  })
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
      message: 'Xóa nghĩa vụ pháp lý thành công',
      data,
    };
  }
}
