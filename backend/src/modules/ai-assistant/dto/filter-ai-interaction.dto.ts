import {
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { REGEX_ISO_DATE } from '../../../common/constants/regex.constant.js';

const trimOptionalString = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
};

export class FilterAiInteractionDto {
  @ApiPropertyOptional({ description: 'Trang hiện tại', default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'page phải là số nguyên' })
  @Min(1, { message: 'page phải lớn hơn hoặc bằng 1' })
  page?: number = 1;

  @ApiPropertyOptional({ description: 'Số bản ghi mỗi trang', default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'limit phải là số nguyên' })
  @Min(1, { message: 'limit phải từ 1 trở lên' })
  @Max(100, { message: 'limit tối đa 100 bản ghi' })
  limit?: number = 20;

  @ApiPropertyOptional({
    description:
      'Lọc theo loại tương tác (VD: LEGAL_QA, LEGAL_TAX_ADVISORY, DEBT_REMINDER_ADVISORY, WEEKLY_SUMMARY)',
  })
  @Transform(trimOptionalString)
  @IsOptional()
  @IsString({ message: 'interactionType phải là chuỗi ký tự' })
  @MaxLength(50, { message: 'interactionType tối đa 50 ký tự' })
  interactionType?: string;

  @ApiPropertyOptional({
    description: 'Từ ngày (YYYY-MM-DD, giờ VN)',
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
    description: 'Đến ngày (YYYY-MM-DD, giờ VN)',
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
}
