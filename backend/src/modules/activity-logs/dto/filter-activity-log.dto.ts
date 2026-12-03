import { IsDateString, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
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
  @IsDateString({}, { message: 'fromDate phải đúng định dạng YYYY-MM-DD' })
  fromDate?: string;

  @IsOptional()
  @IsDateString({}, { message: 'toDate phải đúng định dạng YYYY-MM-DD' })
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
