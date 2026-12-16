import {
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { REGEX_ISO_DATE } from '../../../common/constants/regex.constant.js';

export class CompleteObligationPeriodDto {
  @IsOptional()
  @IsDateString({ strict: true }, { message: 'Ngày hoàn thành phải đúng định dạng YYYY-MM-DD' })
  @Matches(REGEX_ISO_DATE, {
    message: 'Ngày hoàn thành phải đúng định dạng YYYY-MM-DD (không kèm giờ)',
  })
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
