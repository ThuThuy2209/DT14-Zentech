import {
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { REGEX_ISO_DATE } from '../../../common/constants/regex.constant.js';

export const InvoiceReportScope = {
  ALL: 'ALL',
  SALES: 'SALES',
  PURCHASE: 'PURCHASE',
} as const;

export class FilterReportDto {
  @ApiPropertyOptional({
    description: 'Từ ngày (YYYY-MM-DD, múi giờ Việt Nam)',
    example: '2026-01-01',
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
    description: 'Đến ngày (YYYY-MM-DD, múi giờ Việt Nam)',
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

  @ApiPropertyOptional({
    description: 'Lọc theo ID khách hàng (áp dụng cho hóa đơn bán ra, công nợ, hợp đồng)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'customerId phải là số nguyên' })
  @Min(1)
  customerId?: number;

  @ApiPropertyOptional({
    description: 'Lọc theo trạng thái nghiệp vụ của từng loại báo cáo',
  })
  @IsOptional()
  @IsString({ message: 'status phải là chuỗi' })
  status?: string;

  @ApiPropertyOptional({
    description: 'Phạm vi hóa đơn khi xem báo cáo hóa đơn (ALL, SALES, PURCHASE)',
    enum: Object.values(InvoiceReportScope),
    default: InvoiceReportScope.ALL,
  })
  @IsOptional()
  @IsIn(Object.values(InvoiceReportScope), {
    message: `invoiceType phải là một trong các giá trị: ${Object.values(InvoiceReportScope).join(', ')}`,
  })
  invoiceType?: string;
}
