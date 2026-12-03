import { IsDateString, IsInt, IsOptional, IsString, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class CompleteObligationPeriodDto {
  @IsOptional()
  @IsDateString({}, { message: 'Ngày hoàn thành phải đúng định dạng YYYY-MM-DD' })
  completedDate?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'ID tài liệu bằng chứng phải là số nguyên' })
  @Min(1, { message: 'ID tài liệu bằng chứng không hợp lệ' })
  evidenceDocumentId?: number;

  @IsOptional()
  @IsString({ message: 'Ghi chú phải là chuỗi' })
  note?: string;
}
