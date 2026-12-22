import {
  BadRequestException,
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
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface.js';
import { ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { memoryStorage } from 'multer';
import * as path from 'path';
import { BankStatementsService } from '../services/bank-statements.service.js';
import { UploadStatementDto } from '../dto/upload-statement.dto.js';
import { FilterStatementDto } from '../dto/filter-statement.dto.js';
import { CurrentUser } from '../../../common/decorators/current-user.decorator.js';
import {
  type AuthenticatedTenantUser,
  requireCompanyId,
} from '../../../common/utils/tenant.util.js';

const ALLOWED_STATEMENT_EXTS = new Set(['.xlsx', '.xls', '.csv']);
const MAX_STATEMENT_FILE_SIZE = 10 * 1024 * 1024; // 10MB

// Cấu hình Multer dành cho sao kê ngân hàng
const STATEMENT_MULTER_OPTIONS: MulterOptions = {
  storage: memoryStorage(), // lưu trên ram
  fileFilter: (_req: any, file: Express.Multer.File, cb: any) => {
    const extension = path.extname(file.originalname).toLowerCase(); // đuôi file
    if (!ALLOWED_STATEMENT_EXTS.has(extension)) {
      return cb(
        new BadRequestException(
          `Chỉ hỗ trợ tệp sao kê định dạng CSV hoặc Excel (.xlsx, .xls, .csv). Tệp hiện tại: "${extension || 'không xác định'}"`,
        ),
        false,
      );
    }
    cb(null, true);
  },
  limits: {
    fileSize: MAX_STATEMENT_FILE_SIZE,
  },
};

@ApiTags('Bank Statements')
@Controller('bank-statements')
export class BankStatementsController {
  constructor(private readonly bankStatementsService: BankStatementsService) {}

  // 1. Upload file sao kê ngân hàng (Excel hoặc CSV)
  @ApiOperation({ summary: 'Upload file sao kê ngân hàng (Excel/CSV)' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description:
            'Tệp sao kê định dạng .xlsx, .xls hoặc .csv (tối đa 10MB)',
        },
        accountId: {
          type: 'string',
          example: '1',
          description: 'ID tài khoản ngân hàng',
        },
      },
      required: ['file', 'accountId'],
    },
  })
  @Post('upload')
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(FileInterceptor('file', STATEMENT_MULTER_OPTIONS))
  async uploadStatement(
    @UploadedFile() file: any,
    @Body() uploadDto: UploadStatementDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.bankStatementsService.uploadStatement(
      file,
      uploadDto.accountId,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Nhập tệp sao kê ngân hàng và bóc tách dữ liệu thành công',
      data,
    };
  }

  // 2. Lấy danh sách các đợt sao kê đã upload
  @ApiOperation({ summary: 'Lấy danh sách các đợt sao kê đã upload' })
  @Get()
  async findAllStatements(
    @Query() query: FilterStatementDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.bankStatementsService.findAllStatements(
      query,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Lấy danh sách các đợt sao kê thành công',
      data,
    };
  }

  // 3. Lấy chi tiết 1 đợt sao kê
  @ApiOperation({ summary: 'Lấy chi tiết 1 đợt sao kê' })
  @Get(':id')
  async findOneStatement(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.bankStatementsService.findOneStatement(
      id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Lấy thông tin đợt sao kê thành công',
      data,
    };
  }

  // 4. Xóa 1 đợt sao kê (chỉ khi chưa có giao dịch đối chiếu)
  @ApiOperation({ summary: 'Xóa 1 đợt sao kê' })
  @Delete(':id')
  async removeStatement(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.bankStatementsService.removeStatement(
      id,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: data.message,
      data: null,
    };
  }
}
