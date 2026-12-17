import {
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { EmailSendStatus } from '../../../common/constants/status.constant.js';
import { REGEX_ISO_DATE } from '../../../common/constants/regex.constant.js';

export class FilterEmailLogDto {
  @ApiPropertyOptional({
    description: 'Lọc theo trạng thái gửi email',
    enum: Object.values(EmailSendStatus),
  })
  @IsOptional()
  @IsIn(Object.values(EmailSendStatus), {
    message: `sendStatus phải là một trong các giá trị: ${Object.values(EmailSendStatus).join(', ')}`,
  })
  sendStatus?: string;

  @ApiPropertyOptional({
    description: 'Lọc theo ID yêu cầu phê duyệt liên quan',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'approvalId phải là số nguyên' })
  @Min(1)
  approvalId?: number;

  @ApiPropertyOptional({
    description: 'Tìm kiếm theo email người nhận hoặc tiêu đề email',
  })
  @IsOptional()
  @IsString({ message: 'Từ khóa tìm kiếm phải là chuỗi' })
  search?: string;

  @ApiPropertyOptional({
    description: 'Từ ngày gửi (YYYY-MM-DD, giờ Việt Nam)',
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
    description: 'Đến ngày gửi (YYYY-MM-DD, giờ Việt Nam)',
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
