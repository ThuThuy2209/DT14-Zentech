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
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { PurchaseInvoicesService } from './purchase-invoices.service.js';
import { UpdatePurchaseInvoiceDto } from './dto/update-purchase-invoice.dto.js';
import { FilterPurchaseInvoiceDto } from './dto/filter-purchase-invoice.dto.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import {
  ALLOWED_INVOICE_OCR_EXTS,
  ALLOWED_INVOICE_OCR_MIMES,
  docMulterOptions,
} from '../documents/multer.config.js';

@ApiTags('Purchase Invoices')
@Controller('purchase-invoices')
export class PurchaseInvoicesController {
  constructor(
    private readonly purchaseInvoicesService: PurchaseInvoicesService,
  ) {}

  /**
   * ĐỒNG BỘ 25 HÓA ĐƠN MẪU (NÚT [ĐỒNG BỘ TỪ EMAIL])
   */
  @ApiOperation({ summary: 'Đồng bộ hóa đơn mẫu từ email' })
  @Post('sync-demo')
  @HttpCode(HttpStatus.OK)
  async syncDemoInvoices(
    @CurrentUser() user: { id: number; companyId?: number | null },
  ) {
    const data = await this.purchaseInvoicesService.syncDemoInvoices(
      user?.id,
      user?.companyId ?? undefined,
    );
    return {
      success: true,
      message: data.message,
      data,
    };
  }

  /**
   * TẢI LÊN FILE HÓA ĐƠN (PDF / ẢNH) VÀ AI TỰ ĐỘNG BÓC TÁCH (OCR)
   */
  @ApiOperation({
    summary: 'Tải lên file hóa đơn (PDF/Ảnh) để AI bóc tách OCR',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: 'Tệp hóa đơn PDF, JPG, PNG (tối đa 15MB)',
        },
      },
      required: ['file'],
    },
  })
  @Post('upload')
  @UseInterceptors(
    FileInterceptor(
      'file',
      docMulterOptions(ALLOWED_INVOICE_OCR_EXTS, ALLOWED_INVOICE_OCR_MIMES),
    ),
  )
  async uploadInvoice(
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: { id: number; companyId?: number | null },
  ) {
    const data = await this.purchaseInvoicesService.uploadInvoice(
      file,
      user?.id,
      user?.companyId ?? undefined,
    );
    return {
      success: true,
      message: 'Tải lên và bóc tách hóa đơn thành công',
      data,
    };
  }

  /**
   * LẤY DANH SÁCH HÓA ĐƠN ĐẦU VÀO (THEO TAB GIAO DIỆN)
   */
  @ApiOperation({ summary: 'Lấy danh sách hóa đơn đầu vào' })
  @Get()
  async findAll(
    @Query() query: FilterPurchaseInvoiceDto,
    @CurrentUser() user: { id: number; companyId?: number | null },
  ) {
    const data = await this.purchaseInvoicesService.findAll(
      query,
      user?.companyId ?? undefined,
    );
    return {
      success: true,
      message: 'Lấy danh sách hóa đơn đầu vào thành công',
      data,
    };
  }

  /**
   * XEM CHI TIẾT 1 HÓA ĐƠN ĐẦU VÀO (CHO MÀN HÌNH CHIA ĐÔI SPLIT-VIEW)
   */
  @ApiOperation({ summary: 'Xem chi tiết 1 hóa đơn đầu vào' })
  @Get(':id')
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: { id: number; companyId?: number | null },
  ) {
    const data = await this.purchaseInvoicesService.findOne(
      id,
      user?.companyId ?? undefined,
    );
    return {
      success: true,
      message: 'Lấy chi tiết hóa đơn đầu vào thành công',
      data,
    };
  }

  /**
   * CHỈNH SỬA THÔNG TIN BÓC TÁCH CỦA HÓA ĐƠN
   */
  @ApiOperation({ summary: 'Chỉnh sửa thông tin bóc tách của hóa đơn đầu vào' })
  @Patch(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updatePurchaseInvoiceDto: UpdatePurchaseInvoiceDto,
    @CurrentUser() user: { id: number; companyId?: number | null },
  ) {
    const data = await this.purchaseInvoicesService.update(
      id,
      updatePurchaseInvoiceDto,
      user?.id,
      user?.companyId ?? undefined,
    );
    return {
      success: true,
      message: 'Cập nhật thông tin hóa đơn thành công',
      data,
    };
  }

  /**
   * PHÊ DUYỆT / XÁC NHẬN HÓA ĐƠN GHI SỔ
   */
  @ApiOperation({ summary: 'Phê duyệt / xác nhận hóa đơn đầu vào' })
  @Post(':id/confirm')
  async confirm(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: { id: number; companyId?: number | null },
  ) {
    const data = await this.purchaseInvoicesService.confirm(
      id,
      user?.id,
      user?.companyId ?? undefined,
    );
    return {
      success: true,
      message: 'Xác nhận hóa đơn hợp lệ thành công',
      data,
    };
  }

  /**
   * TỪ CHỐI HÓA ĐƠN TRÙNG LẶP HOẶC KHÔNG HỢP LỆ
   */
  @ApiOperation({ summary: 'Từ chối hóa đơn đầu vào' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        reason: {
          type: 'string',
          example: 'Hóa đơn trùng lặp hoặc sai thông tin thuế',
          description: 'Lý do từ chối',
        },
      },
      required: ['reason'],
    },
  })
  @Post(':id/reject')
  async reject(
    @Param('id', ParseIntPipe) id: number,
    @Body('reason') reason: string,
    @CurrentUser() user: { id: number; companyId?: number | null },
  ) {
    const data = await this.purchaseInvoicesService.reject(
      id,
      reason,
      user?.id,
      user?.companyId ?? undefined,
    );
    return {
      success: true,
      message: 'Đã từ chối hóa đơn',
      data,
    };
  }
}
