import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class FilterLegalObligationDto {
  @IsOptional()
  @IsString({ message: 'Trạng thái phải là chuỗi' })
  status?: string;

  @IsOptional()
  @IsString({ message: 'Tính áp dụng phải là chuỗi' })
  applicability?: string;

  @IsOptional()
  @IsString({ message: 'Tần suất phải là chuỗi' })
  frequencyType?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Mã loại nghĩa vụ phải là số nguyên' })
  @Min(1)
  obligationTypeId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Tháng phải là số nguyên' })
  @Min(1)
  @Max(12)
  month?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Năm phải là số nguyên' })
  @Min(2000)
  @Max(2100)
  year?: number;
}
