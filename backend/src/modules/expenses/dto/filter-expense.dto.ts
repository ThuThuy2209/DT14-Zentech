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
import { ExpenseStatus } from '../../../common/constants/status.constant.js';

export class FilterExpenseDto {
  @IsOptional()
  @IsString({ message: 'Danh mục phải là chuỗi' })
  category?: string;

  @IsOptional()
  @IsIn(Object.values(ExpenseStatus), {
    message: 'Trạng thái lọc phải là PAID, UNPAID hoặc CANCELLED',
  })
  status?: string;

  @IsOptional()
  @IsDateString(
    { strict: true },
    { message: 'fromDate phải đúng định dạng YYYY-MM-DD' },
  )
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'fromDate phải đúng định dạng YYYY-MM-DD (không kèm giờ)',
  })
  fromDate?: string;

  @IsOptional()
  @IsDateString(
    { strict: true },
    { message: 'toDate phải đúng định dạng YYYY-MM-DD' },
  )
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'toDate phải đúng định dạng YYYY-MM-DD (không kèm giờ)',
  })
  toDate?: string;

  @IsOptional()
  @IsString({ message: 'Từ khóa tìm kiếm phải là chuỗi' })
  search?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'page phải là số nguyên' })
  @Min(1, { message: 'page tối thiểu là 1' })
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'limit phải là số nguyên' })
  @Min(1, { message: 'limit tối thiểu là 1' })
  @Max(100, { message: 'limit tối đa là 100' })
  limit?: number = 10;
}
