import {
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class UpdateObligationPeriodDto {
  @IsOptional()
  @IsString({ message: 'Tên kỳ thực hiện phải là chuỗi' })
  @MaxLength(100, { message: 'Tên kỳ tối đa 100 ký tự' })
  periodName?: string;

  @IsOptional()
  @IsDateString({ strict: true }, { message: 'Ngày bắt đầu kỳ phải đúng định dạng YYYY-MM-DD' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Ngày bắt đầu kỳ phải đúng định dạng YYYY-MM-DD (không kèm giờ)',
  })
  startDate?: string;

  @IsOptional()
  @IsDateString({ strict: true }, { message: 'Hạn hoàn thành phải đúng định dạng YYYY-MM-DD' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Hạn hoàn thành phải đúng định dạng YYYY-MM-DD (không kèm giờ)',
  })
  dueDate?: string;

  @IsOptional()
  @IsIn(['PENDING', 'IN_PROGRESS', 'COMPLETED', 'NOT_APPLICABLE'], {
    message:
      'Trạng thái kỳ chỉ có thể là PENDING, IN_PROGRESS, COMPLETED hoặc NOT_APPLICABLE',
  })
  status?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'ID tài liệu bằng chứng phải là số nguyên' })
  @Min(1, { message: 'ID tài liệu bằng chứng không hợp lệ' })
  evidenceDocumentId?: number;

  @IsOptional()
  @IsString({ message: 'Ghi chú phải là chuỗi' })
  note?: string;
}
