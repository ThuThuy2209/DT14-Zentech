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
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { LegalsService } from './legals.service.js';
import {
  CreateLegalObligationDto,
  CreateObligationPeriodDto,
} from './dto/create-legal-obligation.dto.js';
import { FilterLegalObligationDto } from './dto/filter-legal-obligation.dto.js';
import { CompleteObligationPeriodDto } from './dto/complete-obligation-period.dto.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';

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
  async getPeriods(@Query() query: FilterLegalObligationDto) {
    const data = await this.service.getPeriods(query);
    return {
      success: true,
      message: 'Lấy danh sách kỳ nghĩa vụ pháp lý thành công',
      data,
    };
  }

  @ApiOperation({ summary: 'Lấy danh sách nghĩa vụ pháp lý kèm các kỳ' })
  @Get()
  async findAll(@Query() query: FilterLegalObligationDto) {
    const data = await this.service.findAll(query);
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
    @CurrentUser() user: { id: number },
  ) {
    const data = await this.service.create(dto, user?.id);
    return {
      success: true,
      message: 'Tạo nghĩa vụ pháp lý thành công',
      data,
    };
  }

  @ApiOperation({ summary: 'Thêm kỳ thực hiện mới cho một nghĩa vụ pháp lý' })
  @Post(':id/periods')
  @HttpCode(HttpStatus.CREATED)
  async addPeriod(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateObligationPeriodDto,
    @CurrentUser() user: { id: number },
  ) {
    const data = await this.service.addPeriod(id, dto, user?.id);
    return {
      success: true,
      message: 'Thêm kỳ nghĩa vụ pháp lý thành công',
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
    @CurrentUser() user: { id: number },
  ) {
    const data = await this.service.completePeriod(periodId, dto, user?.id);
    return {
      success: true,
      message: 'Cập nhật hoàn thành nghĩa vụ pháp lý thành công',
      data,
    };
  }
}
