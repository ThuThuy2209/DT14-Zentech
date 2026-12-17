import { IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class RejectReconciliationDto {
  @Type(() => Number)
  @IsInt({ message: 'ID giao dịch phải là số nguyên' })
  @Min(1, { message: 'ID giao dịch không hợp lệ' })
  transactionId!: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'ID hóa đơn bán ra phải là số nguyên' })
  @Min(1)
  salesInvoiceId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'ID hóa đơn mua vào phải là số nguyên' })
  @Min(1)
  purchaseInvoiceId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'ID khoản chi phí phải là số nguyên' })
  @Min(1)
  expenseId?: number;

  @IsOptional()
  @IsString({ message: 'Lý do từ chối phải là chuỗi ký tự' })
  @MaxLength(500, { message: 'Lý do từ chối tối đa 500 ký tự' })
  notes?: string;
}
