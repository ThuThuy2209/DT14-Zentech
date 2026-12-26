import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';

export const CASHFLOW_FILTERS = ['all', 'bank', 'cash', 'pending'] as const;
export type CashflowFilterType = (typeof CASHFLOW_FILTERS)[number];

export class FilterCashflowLedgerDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Trang phải là số nguyên' })
  @Min(1, { message: 'Trang tối thiểu là 1' })
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Số dòng mỗi trang phải là số nguyên' })
  @Min(1, { message: 'Số dòng mỗi trang tối thiểu là 1' })
  @Max(100, { message: 'Số dòng mỗi trang tối đa là 100' })
  limit?: number = 10;

  @IsOptional()
  @IsIn(CASHFLOW_FILTERS, {
    message: 'Bộ lọc phải là: all, bank, cash hoặc pending',
  })
  filter?: CashflowFilterType = 'all';
}
