import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CreateQuoteItemDto } from './create-quote-item.dto.js';
import {
  PaymentOptionDto,
  PaymentTermDto,
} from '../../../common/dto/payment-term.dto.js';
import { REGEX_UNICODE_CODE } from '../../../common/constants/regex.constant.js';

const trimOptionalString = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
};

export class CreateQuoteDto {
  @IsNotEmpty({ message: 'customerId không được để trống' })
  @Type(() => Number)
  @IsInt({ message: 'customerId phải là số nguyên' })
  customerId: number;

  @Transform(trimOptionalString)
  @IsOptional()
  @IsString({ message: 'Mã báo giá phải là chuỗi ký tự' })
  @MinLength(3, { message: 'Mã báo giá phải có ít nhất 3 ký tự' })
  @MaxLength(50, { message: 'Mã báo giá tối đa 50 ký tự' })
  @Matches(REGEX_UNICODE_CODE, {
    message:
      'Mã báo giá chỉ được chứa chữ cái, chữ số và các ký tự -, _, / (không chứa khoảng trắng)',
  })
  quotationCode?: string;

  @IsOptional()
  @IsDateString({}, { message: 'Ngày lập báo giá không đúng định dạng YYYY-MM-DD' })
  createdDate?: string;

  @IsOptional()
  @IsDateString({}, { message: 'Ngày hết hạn báo giá không đúng định dạng YYYY-MM-DD' })
  validUntil?: string;

  @Transform(trimOptionalString)
  @IsOptional()
  @IsString({ message: 'Ghi chú phải là chuỗi ký tự' })
  @MaxLength(500, { message: 'Ghi chú tối đa 500 ký tự' })
  note?: string;

  @IsOptional()
  @IsString()
  @IsIn(['DRAFT', 'SENT', 'ACCEPTED', 'REJECTED', 'EXPIRED'], {
    message: 'Trạng thái không hợp lệ (DRAFT, SENT, ACCEPTED, REJECTED, EXPIRED)',
  })
  status?: string = 'DRAFT';

  @ApiProperty({ type: () => [CreateQuoteItemDto], description: 'Danh sách hạng mục báo giá' })
  @IsNotEmpty({ message: 'Danh sách hạng mục báo giá (items) không được để trống' })
  @IsArray({ message: 'items phải là một danh sách' })
  @ArrayMinSize(1, { message: 'Báo giá phải có ít nhất 1 hạng mục dịch vụ' })
  @ValidateNested({ each: true })
  @Type(() => CreateQuoteItemDto)
  items: CreateQuoteItemDto[];

  @ApiPropertyOptional({
    type: () => [PaymentTermDto],
    description: 'Danh sách các đợt thanh toán (nếu chỉ chọn 1 phương án, tổng phần trăm = 100%)',
  })
  @IsOptional()
  @IsArray({ message: 'paymentTerms phải là một danh sách' })
  @ValidateNested({ each: true })
  @Type(() => PaymentTermDto)
  paymentTerms?: PaymentTermDto[];

  @ApiPropertyOptional({
    type: () => [PaymentOptionDto],
    description: 'Danh sách nhiều phương án thanh toán trên báo giá để khách hàng lựa chọn',
  })
  @IsOptional()
  @IsArray({ message: 'paymentOptions phải là một danh sách' })
  @ValidateNested({ each: true })
  @Type(() => PaymentOptionDto)
  paymentOptions?: PaymentOptionDto[];
}
