import { IsDateString, IsOptional, Matches } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { REGEX_ISO_DATE } from '../../../common/constants/regex.constant.js';

export class WeeklySummaryDto {
  @ApiPropertyOptional({
    description:
      'Ngày bắt đầu tuần cần tóm tắt (YYYY-MM-DD, giờ VN). Bỏ trống mặc định lấy 7 ngày gần nhất tính đến hôm nay.',
    example: '2026-12-09',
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
    description:
      'Ngày kết thúc tuần cần tóm tắt (YYYY-MM-DD, giờ VN). Bỏ trống mặc định là hôm nay.',
    example: '2026-12-15',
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
