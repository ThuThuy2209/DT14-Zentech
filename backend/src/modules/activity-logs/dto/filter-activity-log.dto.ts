import {
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class FilterActivityLogDto {
  @IsOptional()
  @IsString({ message: 'action phải là chuỗi' })
  action?: string;

  @IsOptional()
  @IsString({ message: 'entityType phải là chuỗi' })
  entityType?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'entityId phải là số nguyên' })
  @Min(1)
  entityId?: number;

  @IsOptional()
  @IsString({ message: 'Từ khóa tìm kiếm phải là chuỗi' })
  search?: string;

  @IsOptional()
  @IsDateString({ strict: true }, { message: 'fromDate phải đúng định dạng YYYY-MM-DD' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'fromDate phải đúng định dạng YYYY-MM-DD (không kèm giờ)',
  })
  fromDate?: string;

  @IsOptional()
  @IsDateString({ strict: true }, { message: 'toDate phải đúng định dạng YYYY-MM-DD' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'toDate phải đúng định dạng YYYY-MM-DD (không kèm giờ)',
  })
  toDate?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'page phải là số nguyên' })
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'limit phải là số nguyên' })
  @Min(1)
  @Max(100)
  limit?: number = 20;
}
