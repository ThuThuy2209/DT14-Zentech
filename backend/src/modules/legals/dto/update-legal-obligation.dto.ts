import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class UpdateLegalObligationDto {
  @IsOptional()
  @IsString({ message: 'Tên nghĩa vụ phải là chuỗi' })
  @MaxLength(255, { message: 'Tên nghĩa vụ tối đa 255 ký tự' })
  obligationName?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Mã loại nghĩa vụ phải là số nguyên' })
  @Min(1, { message: 'Mã loại nghĩa vụ không hợp lệ' })
  obligationTypeId?: number;

  @IsOptional()
  @IsString({ message: 'Tần suất thực hiện phải là chuỗi' })
  @MaxLength(30)
  frequencyType?: string;

  @IsOptional()
  @IsString({ message: 'Mô tả phải là chuỗi' })
  description?: string;

  @IsOptional()
  @IsString({ message: 'Căn cứ pháp lý phải là chuỗi' })
  legalBasis?: string;

  @IsOptional()
  @IsString({ message: 'Nguồn tham khảo phải là chuỗi' })
  @MaxLength(500)
  sourceUrl?: string;

  @IsOptional()
  @IsIn(['APPLICABLE', 'NOT_APPLICABLE', 'NEEDS_VERIFICATION'], {
    message:
      'Tính áp dụng chỉ có thể là APPLICABLE, NOT_APPLICABLE hoặc NEEDS_VERIFICATION',
  })
  applicability?: string;

  @IsOptional()
  @IsIn(['ACTIVE', 'INACTIVE'], {
    message: 'Trạng thái nghĩa vụ chỉ có thể là ACTIVE hoặc INACTIVE',
  })
  status?: string;
}
