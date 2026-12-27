import {
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class ConfirmReconciliationDto {
  @IsInt({ message: 'ID giao dịch phải là số nguyên' })
  transactionId!: number;

  @IsOptional()
  @IsInt({ message: 'ID hóa đơn bán ra phải là số nguyên' })
  salesInvoiceId?: number;

  @IsOptional()
  @IsInt({ message: 'ID hóa đơn mua vào phải là số nguyên' })
  purchaseInvoiceId?: number;

  @IsOptional()
  @IsInt({ message: 'ID khoản chi phí phải là số nguyên' })
  expenseId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'ID khoản thu chờ sao kê phải là số nguyên' })
  @Min(1, { message: 'ID khoản thu chờ sao kê không hợp lệ' })
  pendingPaymentId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Số đợt thanh toán phải là số nguyên' })
  @Min(1, { message: 'Số đợt thanh toán phải từ 1 trở lên' })
  installment?: number;

  @IsNumber({}, { message: 'Số tiền đối chiếu phải là số' })
  @IsPositive({ message: 'Số tiền đối chiếu phải lớn hơn 0' })
  matchedAmount!: number;

  @IsOptional()
  @IsString({ message: 'Ghi chú phải là chuỗi ký tự' })
  notes?: string;
}
