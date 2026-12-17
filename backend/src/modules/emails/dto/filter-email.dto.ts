import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  EmailCategory,
  EmailSyncStatus,
} from '../../../common/constants/status.constant.js';
import { REGEX_ISO_DATE } from '../../../common/constants/regex.constant.js';

export class SyncEmailDto {
  @ApiPropertyOptional({
    description: 'Thư mục hộp thư cần đồng bộ',
    default: 'INBOX',
  })
  @IsOptional()
  @IsString({ message: 'mailbox phải là chuỗi' })
  mailbox?: string = 'INBOX';

  @ApiPropertyOptional({
    description: 'Số lượng email mới nhất tối đa mỗi lần đồng bộ',
    default: 20,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'limit phải là số nguyên' })
  @Min(1)
  @Max(50)
  limit?: number = 20;

  @ApiPropertyOptional({
    description: 'Chỉ đồng bộ các email từ ngày này trở đi (YYYY-MM-DD, giờ VN)',
    example: '2026-12-01',
  })
  @IsOptional()
  @IsDateString(
    { strict: true },
    { message: 'sinceDate phải đúng định dạng YYYY-MM-DD' },
  )
  @Matches(REGEX_ISO_DATE, {
    message: 'sinceDate phải đúng định dạng YYYY-MM-DD (không kèm giờ)',
  })
  sinceDate?: string;
}

export class FilterEmailMessageDto {
  @ApiPropertyOptional({ description: 'Lọc theo ID tài khoản email' })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'emailAccountId phải là số nguyên' })
  @Min(1)
  emailAccountId?: number;

  @ApiPropertyOptional({
    description: 'Lọc theo phân loại email',
    enum: Object.values(EmailCategory),
  })
  @IsOptional()
  @IsIn(Object.values(EmailCategory), {
    message: `category phải là một trong các giá trị: ${Object.values(EmailCategory).join(', ')}`,
  })
  category?: string;

  @ApiPropertyOptional({
    description: 'Lọc theo trạng thái đồng bộ/xử lý',
    enum: Object.values(EmailSyncStatus),
  })
  @IsOptional()
  @IsIn(Object.values(EmailSyncStatus), {
    message: `syncStatus phải là một trong các giá trị: ${Object.values(EmailSyncStatus).join(', ')}`,
  })
  syncStatus?: string;

  @ApiPropertyOptional({
    description: 'Chỉ lấy email có/không có tệp đính kèm',
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true' || value === true) return true;
    if (value === 'false' || value === false) return false;
    return value;
  })
  @IsBoolean({ message: 'hasAttachments phải là true hoặc false' })
  hasAttachments?: boolean;

  @ApiPropertyOptional({
    description: 'Tìm kiếm theo người gửi, người nhận, tiêu đề hoặc nội dung',
  })
  @IsOptional()
  @IsString({ message: 'Từ khóa tìm kiếm phải là chuỗi' })
  search?: string;

  @ApiPropertyOptional({
    description: 'Từ ngày nhận (YYYY-MM-DD, giờ Việt Nam)',
    example: '2026-12-01',
  })
  @IsOptional()
  @IsDateString(
    { strict: true },
    { message: 'fromDate phải đúng định dạng YYYY-MM-DD' },
  )
  @Matches(REGEX_ISO_DATE, {
    message: 'fromDate phải đúng định dạng YYYY-MM-DD (không kèm giờ)',
  })
  fromDate?: string;

  @ApiPropertyOptional({
    description: 'Đến ngày nhận (YYYY-MM-DD, giờ Việt Nam)',
    example: '2026-12-31',
  })
  @IsOptional()
  @IsDateString(
    { strict: true },
    { message: 'toDate phải đúng định dạng YYYY-MM-DD' },
  )
  @Matches(REGEX_ISO_DATE, {
    message: 'toDate phải đúng định dạng YYYY-MM-DD (không kèm giờ)',
  })
  toDate?: string;

  @ApiPropertyOptional({ description: 'Trang hiện tại', default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'page phải là số nguyên' })
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ description: 'Số bản ghi mỗi trang', default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'limit phải là số nguyên' })
  @Min(1)
  @Max(100)
  limit?: number = 20;
}

export class UpdateEmailCategoryDto {
  @ApiProperty({
    description: 'Phân loại mới cho email',
    enum: Object.values(EmailCategory),
    example: EmailCategory.INVOICE,
  })
  @IsIn(Object.values(EmailCategory), {
    message: `category phải là một trong các giá trị: ${Object.values(EmailCategory).join(', ')}`,
  })
  category: string;
}
