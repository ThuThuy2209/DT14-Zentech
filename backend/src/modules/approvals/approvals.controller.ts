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
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import {
  type AuthenticatedTenantUser,
  requireCompanyId,
} from '../../common/utils/tenant.util.js';
import { ApprovalsService } from './approvals.service.js';
import { EmailDispatchService } from '../mailer/email-dispatch.service.js';
import { FilterApprovalDto } from './dto/filter-approval.dto.js';
import { FilterEmailLogDto } from './dto/filter-email-log.dto.js';
import { UpdateApprovalDto } from './dto/update-approval.dto.js';
import { RejectApprovalDto } from './dto/reject-approval.dto.js';
import { SendApprovalEmailDto } from './dto/send-approval-email.dto.js';

@ApiTags('Approvals')
@Controller('approvals')
export class ApprovalsController {
  constructor(
    private readonly service: ApprovalsService,
    private readonly emailDispatchService: EmailDispatchService,
  ) {}

  @ApiOperation({
    summary: 'Lấy danh sách yêu cầu phê duyệt kèm số lượng đang chờ duyệt',
  })
  @Get()
  async findAll(
    @Query() query: FilterApprovalDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.findAll(query, requireCompanyId(user));
    return {
      success: true,
      message: 'Lấy danh sách yêu cầu phê duyệt thành công',
      data,
    };
  }

  @ApiOperation({
    summary: 'Tra cứu nhật ký gửi email ',
  })
  @Get('email-logs')
  async findEmailLogs(
    @Query() query: FilterEmailLogDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.findEmailLogs(
      query,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Lấy nhật ký gửi email thành công',
      data,
    };
  }

  @ApiOperation({ summary: 'Xem chi tiết một yêu cầu phê duyệt' })
  @Get(':id')
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.findOne(id, requireCompanyId(user));
    return {
      success: true,
      message: 'Lấy chi tiết yêu cầu phê duyệt thành công',
      data,
    };
  }

  @ApiOperation({
    summary:
      'Chỉnh sửa bản nháp phê duyệt (tự động chuyển về PENDING nếu sửa sau khi đã duyệt)',
  })
  @Patch(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateApprovalDto,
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
      message: data.approvalRevoked
        ? 'Cập nhật bản nháp thành công. Do nội dung đã thay đổi sau khi duyệt, yêu cầu đã chuyển về PENDING để phê duyệt lại'
        : 'Cập nhật bản nháp phê duyệt thành công',
      data,
    };
  }

  @ApiOperation({ summary: 'Phê duyệt một yêu cầu đang chờ duyệt' })
  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  async approve(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.approve(
      id,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Phê duyệt yêu cầu thành công',
      data,
    };
  }

  @ApiOperation({
    summary: 'Từ chối một yêu cầu đang chờ duyệt (bắt buộc nhập lý do)',
  })
  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  async reject(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RejectApprovalDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.reject(
      id,
      dto,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Từ chối yêu cầu phê duyệt thành công',
      data,
    };
  }

  @ApiOperation({
    summary: 'Gửi email qua SMTP cho yêu cầu đã được phê duyệt (APPROVED)',
  })
  // id bản đối chiếu
  @Post(':id/send-email')
  @HttpCode(HttpStatus.OK)
  async sendEmail(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SendApprovalEmailDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    // Bước này chỉ là kt phê duyệt approved -> email_log chỉ được gửi 1 lần
    const emailPayload = await this.service.prepareApprovedEmail(
      id,
      dto,
      requireCompanyId(user),
    );

    // kt xong truyền data -> gửi mail
    const data = await this.emailDispatchService.sendApprovalEmail({
      ...emailPayload,
      userId: user?.id,
      sentAction: 'SEND_APPROVED_EMAIL',
      sentDescription: `Gửi email thành công tới ${emailPayload.recipient} cho yêu cầu phê duyệt #${id} (Tiêu đề: ${emailPayload.subject})`,
      failedDescription: `Gửi email thất bại tới ${emailPayload.recipient} cho yêu cầu phê duyệt #${id}`,
    });
    return {
      success: true,
      message: 'Gửi email thành công',
      data,
    };
  }
}
