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
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import {
  type AuthenticatedTenantUser,
  requireCompanyId,
} from '../../common/utils/tenant.util.js';
import { EmailsService } from './emails.service.js';
import { ConnectEmailAccountDto } from './dto/connect-email-account.dto.js';
import {
  FilterEmailMessageDto,
  SyncEmailDto,
  UpdateEmailCategoryDto,
} from './dto/filter-email.dto.js';

@ApiTags('Emails')
@Controller('emails')
export class EmailsController {
  constructor(private readonly service: EmailsService) {}

  @ApiOperation({
    summary:
      'Kết nối hoặc cập nhật cấu hình tài khoản email doanh nghiệp (dùng chung IMAP & SMTP)',
    description:
      'Doanh nghiệp bắt buộc nhập emailAddress và password (App Password) mỗi lần kết nối hoặc cập nhật cấu hình để dùng chung cho chiều nhận (IMAP) và gửi (SMTP).',
  })
  @Post('accounts')
  @HttpCode(HttpStatus.CREATED)
  async connectAccount(
    @Body() dto: ConnectEmailAccountDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.connectAccount(
      dto,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: data.connected
        ? 'Kết nối tài khoản email thành công'
        : 'Cấu hình chưa đúng hoặc kết nối thất bại, vui lòng kiểm tra lại',
      data,
    };
  }

  @ApiOperation({ summary: 'Lấy danh sách tài khoản email đã kết nối' })
  @Get('accounts')
  async findAllAccounts(@CurrentUser() user: AuthenticatedTenantUser) {
    const data = await this.service.findAllAccounts(requireCompanyId(user));
    return {
      success: true,
      message: 'Lấy danh sách tài khoản email thành công',
      data,
    };
  }

  @ApiOperation({ summary: 'Kiểm tra kết nối IMAP của tài khoản email' })
  @Post('accounts/:id/test-connection')
  @HttpCode(HttpStatus.OK)
  async testConnection(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.testConnection(
      id,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Kết nối tài khoản email hoạt động bình thường',
      data,
    };
  }

  @ApiOperation({ summary: 'Đồng bộ email mới và tệp đính kèm từ hộp thư IMAP' })
  @Post('accounts/:id/sync')
  @HttpCode(HttpStatus.OK)
  async syncAccount(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SyncEmailDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.syncAccount(
      id,
      dto,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: `Đồng bộ thành công ${data.newlySyncedCount} email mới`,
      data,
    };
  }

  @ApiOperation({ summary: 'Ngắt kết nối tài khoản email và xóa mật khẩu đã lưu' })
  @Post('accounts/:id/disconnect')
  @HttpCode(HttpStatus.OK)
  async disconnectAccount(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.disconnectAccount(
      id,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Ngắt kết nối tài khoản email thành công',
      data,
    };
  }

  @ApiOperation({
    summary: 'Xóa tài khoản email (khi chưa có email đồng bộ)',
  })
  @Delete('accounts/:id')
  async removeAccount(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.removeAccount(
      id,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Xóa tài khoản email thành công',
      data,
    };
  }

  @ApiOperation({
    summary: 'Tra cứu danh sách email đã đồng bộ (lọc phân loại, đính kèm, từ khóa, ngày nhận)',
  })
  @Get('messages')
  async findAllMessages(
    @Query() query: FilterEmailMessageDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.findAllMessages(
      query,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Lấy danh sách email đã đồng bộ thành công',
      data,
    };
  }

  @ApiOperation({ summary: 'Xem chi tiết nội dung email và danh sách tệp đính kèm' })
  @Get('messages/:id')
  async findOneMessage(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.findOneMessage(id, requireCompanyId(user));
    return {
      success: true,
      message: 'Lấy chi tiết email thành công',
      data,
    };
  }

  @ApiOperation({ summary: 'Cập nhật phân loại của email (INVOICE, CUSTOMER, CONTRACT, OTHER)' })
  @Patch('messages/:id/category')
  async updateCategory(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateEmailCategoryDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.updateCategory(
      id,
      dto,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Cập nhật phân loại email thành công',
      data,
    };
  }

  @ApiOperation({ summary: 'Tải xuống tệp đính kèm từ email' })
  @Get('attachments/:attachmentId/download')
  async downloadAttachment(
    @Param('attachmentId', ParseIntPipe) attachmentId: number,
    @Res() res: Response,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const { absPath, fileName } = await this.service.getAttachmentForDownload(
      attachmentId,
      requireCompanyId(user),
    );
    res.download(absPath, fileName);
  }

  @ApiOperation({
    summary: 'Lưu tệp đính kèm email vào kho Tài liệu (documents) gắn liên kết email nguồn',
  })
  @Post('attachments/:attachmentId/save-document')
  @HttpCode(HttpStatus.CREATED)
  async saveAttachmentAsDocument(
    @Param('attachmentId', ParseIntPipe) attachmentId: number,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.saveAttachmentAsDocument(
      attachmentId,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Lưu tệp đính kèm vào kho tài liệu thành công',
      data,
    };
  }

  @ApiOperation({
    summary: 'Đẩy tệp đính kèm hóa đơn từ email sang OCR tạo Hóa đơn đầu vào (FR-20)',
  })
  @Post('attachments/:attachmentId/import-invoice')
  @HttpCode(HttpStatus.CREATED)
  async importAttachmentAsInvoice(
    @Param('attachmentId', ParseIntPipe) attachmentId: number,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.importAttachmentAsInvoice(
      attachmentId,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Tiếp nhận và bóc tách hóa đơn từ email thành công',
      data,
    };
  }

  @ApiOperation({
    summary: 'Danh sách tệp đính kèm hóa đơn từ email chưa bóc tách OCR',
  })
  @Get('pending-invoice-attachments')
  async getPendingInvoiceAttachments(
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.getPendingInvoiceAttachments(
      requireCompanyId(user),
    );
    return {
      success: true,
      data,
    };
  }

  @ApiOperation({
    summary: 'Đẩy tuần tự các tệp đính kèm hóa đơn chưa xử lý từ email sang OCR',
  })
  @Post('import-pending-invoices')
  @HttpCode(HttpStatus.OK)
  async importPendingInvoiceAttachments(
    @CurrentUser() user: AuthenticatedTenantUser,
    @Body() body?: { limit?: number },
  ) {
    const data = await this.service.importPendingInvoiceAttachments(
      user?.id,
      requireCompanyId(user),
      body?.limit,
    );
    return {
      success: true,
      message: `Đã xử lý ${data.processedCount} tệp từ email${data.remainingCount > 0 ? `, còn ${data.remainingCount} tệp chưa bóc` : ''}`,
      data,
    };
  }
}
