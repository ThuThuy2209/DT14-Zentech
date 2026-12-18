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
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AcceptanceService } from './acceptance.service.js';
import { CreateAcceptanceDto } from './dto/create-acceptance.dto.js';
import { UpdateAcceptanceDto } from './dto/update-acceptance.dto.js';
import { FilterAcceptanceDto } from './dto/filter-acceptance.dto.js';
import { AttachEvidenceDto } from './dto/attach-evidence.dto.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { docMulterOptions } from '../documents/multer.config.js';
import {
  type AuthenticatedTenantUser,
  requireCompanyId,
} from '../../common/utils/tenant.util.js';

@ApiTags('Acceptance')
@Controller('acceptances')
export class AcceptanceController {
  constructor(private readonly acceptanceService: AcceptanceService) {}

  /**
   * Xem danh sách tất cả hồ sơ nghiệm thu (Phân trang, tìm kiếm, lọc)
   */
  @ApiOperation({ summary: 'Xem danh sách hồ sơ nghiệm thu' })
  @Get()
  async findAll(
    @Query() query: FilterAcceptanceDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.acceptanceService.findAll(
      query,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Lấy danh sách hồ sơ nghiệm thu thành công',
      data,
    };
  }

  /**
   * Xem chi tiết 1 hồ sơ nghiệm thu
   */
  @ApiOperation({ summary: 'Xem chi tiết 1 hồ sơ nghiệm thu' })
  @Get(':id')
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.acceptanceService.findOne(
      id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Lấy thông tin chi tiết hồ sơ nghiệm thu thành công',
      data,
    };
  }

  /**
   * Tạo mới hồ sơ nghiệm thu
   */
  @ApiOperation({ summary: 'Tạo mới hồ sơ nghiệm thu' })
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Body() createAcceptanceDto: CreateAcceptanceDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.acceptanceService.create(
      createAcceptanceDto,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Tạo hồ sơ nghiệm thu thành công',
      data,
    };
  }

  /**
   * Cập nhật hồ sơ nghiệm thu (nội dung, kết quả, vấn đề cần khắc phục...)
   */
  @ApiOperation({ summary: 'Cập nhật hồ sơ nghiệm thu' })
  @Patch(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateAcceptanceDto: UpdateAcceptanceDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.acceptanceService.update(
      id,
      updateAcceptanceDto,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Cập nhật hồ sơ nghiệm thu thành công',
      data,
    };
  }

  /**
   * Đính kèm tài liệu minh chứng vào hồ sơ nghiệm thu
   * (hỗ trợ cả upload file FormData hoặc truyền documentId JSON)
   */
  @ApiOperation({
    summary: 'Đính kèm tài liệu minh chứng vào hồ sơ nghiệm thu',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: 'Tệp minh chứng tải lên trực tiếp (tùy chọn nếu truyền documentId)',
        },
        documentId: {
          type: 'integer',
          description: 'ID tài liệu đã có sẵn trong kho Documents (tùy chọn)',
        },
        documentName: {
          type: 'string',
          description: 'Tên hiển thị tài liệu (tùy chọn)',
        },
        filePath: {
          type: 'string',
          description: 'Đường dẫn tệp minh chứng ngoài (tùy chọn)',
        },
        fileType: {
          type: 'string',
          description: 'Loại tệp (VD: PDF, PNG, JPG - tùy chọn)',
        },
      },
    },
  })
  @Post(':id/evidence')
  @UseInterceptors(FileInterceptor('file', docMulterOptions()))
  async attachEvidence(
    @Param('id', ParseIntPipe) id: number,
    @Body() attachEvidenceDto: AttachEvidenceDto,
    @CurrentUser() user: AuthenticatedTenantUser,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const data = await this.acceptanceService.attachEvidence(
      id,
      attachEvidenceDto,
      user?.id,
      file,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Đính kèm tài liệu minh chứng thành công',
      data,
    };
  }
}
