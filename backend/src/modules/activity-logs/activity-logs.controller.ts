import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ActivityLogsService } from './activity-logs.service.js';
import { FilterActivityLogDto } from './dto/filter-activity-log.dto.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import {
  type AuthenticatedTenantUser,
  requireCompanyId,
} from '../../common/utils/tenant.util.js';

@ApiTags('Activity Logs')
@Controller('activity-logs')
export class ActivityLogsController {
  constructor(private readonly service: ActivityLogsService) {}

  @ApiOperation({
    summary:
      'Tra cứu lịch sử nhật ký hoạt động (lọc theo hành động, đối tượng, thời gian)',
  })
  @Get()
  async findAll(
    @Query() query: FilterActivityLogDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.findAll(query, requireCompanyId(user));
    return {
      success: true,
      message: 'Lấy danh sách nhật ký hoạt động thành công',
      data,
    };
  }

  @ApiOperation({ summary: 'Xem chi tiết một bản ghi nhật ký hoạt động' })
  @Get(':id')
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.findOne(id, requireCompanyId(user));
    return {
      success: true,
      message: 'Lấy chi tiết nhật ký hoạt động thành công',
      data,
    };
  }
}
