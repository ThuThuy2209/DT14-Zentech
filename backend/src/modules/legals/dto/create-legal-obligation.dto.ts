import {
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { REGEX_ISO_DATE } from '../../../common/constants/regex.constant.js';

export class CreateLegalObligationDto {
  @IsNotEmpty({ message: 'Tên nghĩa vụ pháp lý không được để trống' })
  @IsString({ message: 'Tên nghĩa vụ phải là chuỗi' })
  @MaxLength(255, { message: 'Tên nghĩa vụ tối đa 255 ký tự' })
  obligationName!: string;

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
  @IsString({ message: 'Tên kỳ phải là chuỗi' })
  @MaxLength(100)
  periodName?: string;

  @IsOptional()
  @IsDateString({ strict: true }, { message: 'Ngày bắt đầu kỳ phải đúng định dạng YYYY-MM-DD' })
  @Matches(REGEX_ISO_DATE, {
    message: 'Ngày bắt đầu kỳ phải đúng định dạng YYYY-MM-DD (không kèm giờ)',
  })
  startDate?: string;

  @IsOptional()
  @IsDateString({ strict: true }, { message: 'Hạn hoàn thành phải đúng định dạng YYYY-MM-DD' })
  @Matches(REGEX_ISO_DATE, {
    message: 'Hạn hoàn thành phải đúng định dạng YYYY-MM-DD (không kèm giờ)',
  })
  dueDate?: string;

  @IsOptional()
  @IsString({ message: 'Ghi chú phải là chuỗi' })
  note?: string;
}

export class CreateObligationPeriodDto {
  @IsNotEmpty({ message: 'Tên kỳ thực hiện không được để trống' })
  @IsString({ message: 'Tên kỳ phải là chuỗi' })
  @MaxLength(100, { message: 'Tên kỳ tối đa 100 ký tự' })
  periodName!: string;

  @IsOptional()
  @IsDateString({ strict: true }, { message: 'Ngày bắt đầu kỳ phải đúng định dạng YYYY-MM-DD' })
  @Matches(REGEX_ISO_DATE, {
    message: 'Ngày bắt đầu kỳ phải đúng định dạng YYYY-MM-DD (không kèm giờ)',
  })
  startDate?: string;

  @IsNotEmpty({ message: 'Hạn hoàn thành không được để trống' })
  @IsDateString({ strict: true }, { message: 'Hạn hoàn thành phải đúng định dạng YYYY-MM-DD' })
  @Matches(REGEX_ISO_DATE, {
    message: 'Hạn hoàn thành phải đúng định dạng YYYY-MM-DD (không kèm giờ)',
  })
  dueDate!: string;

  @IsOptional()
  @IsString({ message: 'Ghi chú phải là chuỗi' })
  note?: string;
}
