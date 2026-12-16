import {
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { ExpenseStatus } from '../../../common/constants/status.constant.js';
import {
  REGEX_ISO_DATE,
  REGEX_TITLE_TEXT,
} from '../../../common/constants/regex.constant.js';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreateExpenseDto {
  @Transform(trimString)
  @IsNotEmpty({ message: 'Danh mục chi phí không được để trống' })
  @IsString({ message: 'Danh mục chi phí phải là chuỗi ký tự' })
  @MinLength(2, { message: 'Danh mục chi phí phải có ít nhất 2 ký tự' })
  @MaxLength(100, { message: 'Danh mục chi phí tối đa 100 ký tự' })
  @Matches(REGEX_TITLE_TEXT, {
    message: 'Danh mục chi phí phải chứa chữ cái và không có ký tự đặc biệt lạ',
  })
  category!: string;

  @Transform(trimString)
  @IsOptional()
  @IsString({ message: 'Mô tả chi phí phải là chuỗi ký tự' })
  description?: string;

  @IsNotEmpty({ message: 'Số tiền chi không được để trống' })
  @Type(() => Number)
  @IsNumber({}, { message: 'Số tiền chi phải là một số hợp lệ' })
  @IsPositive({ message: 'Số tiền chi phải lớn hơn 0' })
  amount!: number;

  @IsNotEmpty({ message: 'Ngày phát sinh chi phí không được để trống' })
  @IsDateString(
    { strict: true },
    { message: 'Ngày phát sinh chi phí phải đúng định dạng YYYY-MM-DD' },
  )
  @Matches(REGEX_ISO_DATE, {
    message: 'Ngày phát sinh chi phí phải đúng định dạng YYYY-MM-DD (không kèm giờ)',
  })
  expenseDate!: string;

  @IsOptional()
  @IsDateString(
    { strict: true },
    { message: 'Hạn thanh toán phải đúng định dạng YYYY-MM-DD' },
  )
  @Matches(REGEX_ISO_DATE, {
    message: 'Hạn thanh toán phải đúng định dạng YYYY-MM-DD (không kèm giờ)',
  })
  dueDate?: string;

  @IsOptional()
  @IsIn(Object.values(ExpenseStatus), {
    message: 'Trạng thái chi phí phải là PAID, UNPAID hoặc CANCELLED',
  })
  status?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Mã tài liệu chứng từ (documentId) phải là số nguyên' })
  @Min(1, { message: 'Mã tài liệu chứng từ không hợp lệ' })
  documentId?: number;
}
