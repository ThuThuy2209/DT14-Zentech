import { Type } from 'class-transformer';
import {
  IsArray,
  IsDateString,
  IsInt,
  IsOptional,
  Min,
  ValidateNested,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaymentTermDto } from '../../../common/dto/payment-term.dto.js';

export class ConvertQuoteToContractDto {
  @ApiPropertyOptional({
    example: 2,
    description: 'Số thứ tự phương án thanh toán khách hàng đã chọn từ báo giá (1, 2, 3...)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'selectedPaymentOption phải là số nguyên' })
  @Min(1, { message: 'selectedPaymentOption phải từ 1 trở lên' })
  selectedPaymentOption?: number;

  @ApiPropertyOptional({
    type: () => [PaymentTermDto],
    description: 'Hoặc truyền trực tiếp danh sách đợt thanh toán áp dụng cho hợp đồng',
  })
  @IsOptional()
  @IsArray({ message: 'paymentTerms phải là một danh sách' })
  @ValidateNested({ each: true })
  @Type(() => PaymentTermDto)
  paymentTerms?: PaymentTermDto[];

  @ApiPropertyOptional({
    example: '2026-12-10',
    description: 'Ngày bắt đầu hợp đồng (YYYY-MM-DD). Nếu bỏ trống sẽ lấy ngày hôm nay.',
  })
  @IsOptional()
  @IsDateString({}, { message: 'Ngày bắt đầu hợp đồng không đúng định dạng YYYY-MM-DD' })
  startDate?: string;
}
