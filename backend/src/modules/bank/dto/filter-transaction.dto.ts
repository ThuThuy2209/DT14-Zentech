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
import { ReconciliationStatus } from '../../../common/constants/status.constant.js';
import { REGEX_ISO_DATE } from '../../../common/constants/regex.constant.js';
import { TransactionType } from '../constants/bank.constant.js';

export class FilterTransactionDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'ID đợt sao kê phải là số nguyên' })
  @Min(1, { message: 'ID đợt sao kê không hợp lệ' })
  statementId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'ID tài khoản ngân hàng phải là số nguyên' })
  @Min(1, { message: 'ID tài khoản ngân hàng không hợp lệ' })
  accountId?: number;

  @IsOptional()
  @IsIn(Object.values(ReconciliationStatus), {
    message: 'Trạng thái đối chiếu không hợp lệ',
  })
  reconciliationStatus?: string;

  @IsOptional()
  @IsIn(Object.values(TransactionType), {
    message: 'Loại giao dịch phải là IN (tiền vào), OUT (tiền ra) hoặc ALL',
  })
  type?: string;

  @IsOptional()
  @IsString({ message: 'Từ khóa tìm kiếm phải là chuỗi' })
  search?: string;

  @IsOptional()
  @IsDateString(
    { strict: true },
    { message: 'fromDate phải đúng định dạng YYYY-MM-DD' },
  )
  @Matches(REGEX_ISO_DATE, {
    message: 'fromDate phải đúng định dạng YYYY-MM-DD (không kèm giờ)',
  })
  fromDate?: string;

  @IsOptional()
  @IsDateString(
    { strict: true },
    { message: 'toDate phải đúng định dạng YYYY-MM-DD' },
  )
  @Matches(REGEX_ISO_DATE, {
    message: 'toDate phải đúng định dạng YYYY-MM-DD (không kèm giờ)',
  })
  toDate?: string;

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
  limit?: number = 20;
}
