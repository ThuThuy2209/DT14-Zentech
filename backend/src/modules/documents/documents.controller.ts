import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import type { Response } from 'express';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { DocumentsService } from './documents.service.js';
import { UploadDocumentDto } from './dto/upload-document.dto.js';
import { FilterDocumentDto } from './dto/filter-document.dto.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { docMulterOptions } from './multer.config.js';

@ApiTags('Documents')
@Controller('documents')
export class DocumentsController {
  constructor(private readonly service: DocumentsService) {}

  @ApiOperation({
    summary: 'Tải lên tài liệu / bằng chứng mới (PDF, ảnh, Word, Excel)',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: 'Tệp tài liệu (tối đa 15MB)',
        },
        documentName: {
          type: 'string',
          description: 'Tên hiển thị tài liệu (mặc định lấy tên file)',
        },
        documentType: {
          type: 'string',
          description:
            'Loại tài liệu (VD: LEGAL_EVIDENCE, ACCEPTANCE_EVIDENCE, CONTRACT, OTHER)',
        },
        emailMessageId: {
          type: 'integer',
          description: 'ID email nguồn liên kết (tùy chọn)',
        },
      },
      required: ['file'],
    },
  })
  @Post('upload')
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(FileInterceptor('file', docMulterOptions()))
  async upload(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: UploadDocumentDto,
    @CurrentUser() user: { id: number },
  ) {
    const data = await this.service.upload(file, dto, user?.id);
    return {
      success: true,
      message: 'Tải lên tài liệu thành công',
      data,
    };
  }

  @ApiOperation({ summary: 'Lấy danh sách tài liệu (lọc theo loại, từ khóa)' })
  @Get()
  async findAll(@Query() query: FilterDocumentDto) {
    const data = await this.service.findAll(query);
    return {
      success: true,
      message: 'Lấy danh sách tài liệu thành công',
      data,
    };
  }

  @ApiOperation({ summary: 'Xem thông tin chi tiết một tài liệu' })
  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number) {
    const data = await this.service.findOne(id);
    return {
      success: true,
      message: 'Lấy thông tin tài liệu thành công',
      data,
    };
  }

  @ApiOperation({ summary: 'Tải xuống tệp tài liệu theo ID' })
  @Get(':id/download')
  async download(@Param('id', ParseIntPipe) id: number, @Res() res: Response) {
    const { absPath, documentName } = await this.service.getFileForDownload(id);
    res.download(absPath, documentName);
  }

  @ApiOperation({ summary: 'Xóa tài liệu (khi chưa liên kết nghiệp vụ)' })
  @Delete(':id')
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: { id: number },
  ) {
    const data = await this.service.remove(id, user?.id);
    return {
      success: true,
      message: 'Xóa tài liệu thành công',
      data,
    };
  }
}
