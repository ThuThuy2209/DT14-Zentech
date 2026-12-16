import {
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MinLength,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';

const trimOptionalString = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
};

export class UpdateAcceptanceDto {
  @IsOptional()
  @IsDateString({}, { message: 'Ngày nghiệm thu không đúng định dạng YYYY-MM-DD' })
  acceptanceDate?: string;

  @Transform(trimOptionalString)
  @IsOptional()
  @IsString({ message: 'Nội dung nghiệm thu phải là chuỗi' })
  @MinLength(5, { message: 'Nội dung nghiệm thu phải có ít nhất 5 ký tự' })
  @Matches(/^(?=.*[\p{L}]).+$/su, {
    message: 'Nội dung nghiệm thu phải chứa chữ cái mô tả hợp lệ',
  })
  content?: string;

  @IsOptional()
  @IsString({ message: 'Kết quả nghiệm thu phải là chuỗi' })
  @IsIn(['PASSED', 'FAILED', 'NEED_FIX'], {
    message: 'Kết quả nghiệm thu chỉ có thể là: PASSED (Đạt), FAILED (Không đạt), NEED_FIX (Cần sửa đổi)',
  })
  result?: string;

  @Transform(trimOptionalString)
  @IsOptional()
  @IsString({ message: 'Ghi chú các lỗi / vấn đề phát sinh phải là chuỗi' })
  issues?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'evidenceDocumentId phải là số nguyên ID của tài liệu' })
  evidenceDocumentId?: number;
}
