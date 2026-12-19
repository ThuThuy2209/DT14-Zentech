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
import { NotificationsService } from './notifications.service.js';
import { CreateNotificationDto } from './dto/create-notification.dto.js';
import { FilterNotificationDto } from './dto/filter-notification.dto.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import {
  type AuthenticatedTenantUser,
  requireCompanyId,
} from '../../common/utils/tenant.util.js';

@ApiTags('Notifications')
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}

  @ApiOperation({ summary: 'Lấy danh sách thông báo và số thông báo chưa đọc' })
  @Get()
  async findAll(
    @Query() query: FilterNotificationDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.findAll(
      query,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Lấy danh sách thông báo thành công',
      data,
    };
  }

  @ApiOperation({
    summary:
      'Quét và tạo thông báo tự động từ nghĩa vụ sắp hạn, công nợ quá hạn và hóa đơn lỗi',
  })
  @Post('sync-alerts')
  @HttpCode(HttpStatus.OK)
  async syncAlerts(@CurrentUser() user: AuthenticatedTenantUser) {
    const data = await this.service.syncAlerts(
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: data.message,
      data,
    };
  }

  @ApiOperation({ summary: 'Tạo thông báo mới' })
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Body() dto: CreateNotificationDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.create(
      dto,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Tạo thông báo thành công',
      data,
    };
  }

  @ApiOperation({ summary: 'Đánh dấu tất cả thông báo là đã đọc' })
  @Patch('read-all')
  async markAllAsRead(@CurrentUser() user: AuthenticatedTenantUser) {
    const data = await this.service.markAllAsRead(
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Đã đánh dấu đọc tất cả thông báo',
      data,
    };
  }

  @ApiOperation({ summary: 'Đánh dấu một thông báo là đã đọc' })
  @Patch(':id/read')
  async markAsRead(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.markAsRead(
      id,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Đã đánh dấu đọc thông báo',
      data,
    };
  }

  @ApiOperation({ summary: 'Xóa một thông báo' })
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
      message: 'Xóa thông báo thành công',
      data,
    };
  }
}
