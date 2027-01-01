import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { TaxDeclarationsService } from './tax-declarations.service.js';
import { GenerateTaxDeclarationDto } from './dto/generate-tax-declaration.dto.js';
import { FilterTaxDeclarationDto } from './dto/filter-tax-declaration.dto.js';
import { ApproveTaxDeclarationDto } from './dto/approve-tax-declaration.dto.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import {
  type AuthenticatedTenantUser,
  requireCompanyId,
} from '../../common/utils/tenant.util.js';

@ApiTags('Tax Declarations')
@Controller('tax-declarations')
export class TaxDeclarationsController {
  constructor(private readonly service: TaxDeclarationsService) {}

  @ApiOperation({
    summary:
      'Xem trước số liệu tính toán Tờ khai thuế GTGT Mẫu 01/GTGT (Không lưu)',
    description:
      'Tính toán trước các chỉ tiêu Mẫu 01/GTGT theo Quý từ hóa đơn đầu ra và đầu vào hợp lệ, kèm danh sách hóa đơn bị loại trừ (trùng lặp, sai MST).',
  })
  @ApiResponse({ status: 200, description: 'Tính toán thành công' })
  @Post('preview')
  @HttpCode(HttpStatus.OK)
  async preview(
    @Body() dto: GenerateTaxDeclarationDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.preview(dto, requireCompanyId(user));
    return {
      success: true,
      message: 'Xem trước số liệu tính toán Tờ khai thuế thành công',
      data,
    };
  }

  @ApiOperation({
    summary: 'Tạo bản nháp Tờ khai thuế GTGT và lưu vào danh sách chờ duyệt',
    description:
      'Tính toán và tạo bản nháp tờ khai Mẫu 01/GTGT, lưu vào hệ thống phê duyệt (ApprovalRequest) ở trạng thái PENDING chờ chủ doanh nghiệp duyệt.',
  })
  @ApiResponse({ status: 201, description: 'Tạo bản nháp thành công' })
  @Post('generate')
  @HttpCode(HttpStatus.CREATED)
  async generate(
    @Body() dto: GenerateTaxDeclarationDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.generate(
      dto,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Lập bản nháp Tờ khai thuế GTGT thành công',
      data,
    };
  }

  @ApiOperation({
    summary: 'Lấy danh sách các bản nháp Tờ khai thuế đã lập',
    description:
      'Hỗ trợ lọc theo năm và trạng thái phê duyệt (PENDING, APPROVED, REJECTED).',
  })
  @Get()
  async findAll(
    @Query() query: FilterTaxDeclarationDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.findAll(query, requireCompanyId(user));
    return {
      success: true,
      message: 'Lấy danh sách bản nháp tờ khai thuế thành công',
      data,
    };
  }

  @ApiOperation({
    summary: 'Lấy chi tiết một bản nháp Tờ khai thuế kèm Bảng kê đối chiếu',
    description:
      'Trả về đầy đủ các chỉ tiêu thuế ([21] đến [43]), bảng kê 23 hóa đơn mua vào hợp lệ, bảng kê hóa đơn bán ra và danh sách cảnh báo hóa đơn bị loại trừ.',
  })
  @Get(':id')
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.findOne(id, requireCompanyId(user));
    return {
      success: true,
      message: 'Lấy chi tiết bản nháp tờ khai thuế thành công',
      data,
    };
  }

  @ApiOperation({
    summary:
      'Phê duyệt hoặc Từ chối bản nháp Tờ khai thuế (RULE10, RULE15 & AC03)',
    description:
      'Chủ doanh nghiệp kiểm tra số liệu và quyết định phê duyệt (APPROVED) hoặc từ chối (REJECTED) bản nháp.',
  })
  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  async approve(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ApproveTaxDeclarationDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.approve(
      id,
      dto,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: data.message,
      data: data.approval,
    };
  }

  @ApiOperation({
    summary:
      'Xuất Tờ khai thuế Mẫu 01/GTGT và Bảng kê đối chiếu ra file Excel (.xlsx)',
    description:
      'Xuất file Excel gồm 4 Sheet: (1) Tờ khai Mẫu 01/GTGT, (2) Bảng kê mua vào hợp lệ, (3) Danh sách hóa đơn cảnh báo bị loại trừ, (4) Bảng kê hóa đơn bán ra.',
  })
  @ApiResponse({
    status: 200,
    description: 'Xuất file Excel thành công (.xlsx)',
    schema: {
      type: 'string',
      format: 'binary',
    },
  })
  @Get(':id/export')
  async exportExcel(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedTenantUser,
    @Res() res: Response,
  ) {
    const buffer = await this.service.exportExcel(id, requireCompanyId(user));
    const filename = `ToKhai_GTGT_01_${id}_${Date.now()}.xlsx`;

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.end(buffer);
  }
}
