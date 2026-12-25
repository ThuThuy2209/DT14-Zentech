import {
  IsArray,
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
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaymentTermDto } from '../../../common/dto/payment-term.dto.js';
import {
  REGEX_TITLE_TEXT,
  REGEX_UNICODE_CODE,
} from '../../../common/constants/regex.constant.js';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const trimOptionalString = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
};

export class CreateContractDto {
  @IsNotEmpty({ message: 'customerId không được để trống' })
  @Type(() => Number)
  @IsInt({ message: 'customerId phải là số nguyên' })
  customerId: number;

  @Transform(trimString)
  @IsNotEmpty({ message: 'Tên hợp đồng không được để trống' })
  @IsString({ message: 'Tên hợp đồng phải là chuỗi' })
  @MinLength(5, { message: 'Tên hợp đồng phải có ít nhất 5 ký tự' })
  @MaxLength(255, { message: 'Tên hợp đồng tối đa 255 ký tự' })
  @Matches(REGEX_TITLE_TEXT, {
    message:
      'Tên hợp đồng không hợp lệ (phải có chữ cái và không chứa ký tự đặc biệt lạ)',
  })
  contractName: string;

  @Transform(trimOptionalString)
  @IsOptional()
  @IsString({ message: 'Mã hợp đồng phải là chuỗi' })
  @MinLength(3, { message: 'Mã hợp đồng phải có ít nhất 3 ký tự' })
  @MaxLength(50, { message: 'Mã hợp đồng tối đa 50 ký tự' })
  @Matches(REGEX_UNICODE_CODE, {
    message:
      'Mã hợp đồng chỉ được chứa chữ cái, chữ số và các ký tự -, _, / (không chứa khoảng trắng)',
  })
  contractCode?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'quotationId phải là số nguyên' })
  quotationId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'templateVersionId phải là số nguyên' })
  templateVersionId?: number;

  @IsNotEmpty({ message: 'Giá trị hợp đồng không được để trống' })
  @Type(() => Number)
  @IsNumber({}, { message: 'Giá trị hợp đồng phải là số' })
  @IsPositive({ message: 'Giá trị hợp đồng phải lớn hơn 0' })
  contractValue: number;

  @IsOptional()
  @IsDateString({}, { message: 'Ngày bắt đầu hợp đồng không đúng định dạng YYYY-MM-DD' })
  startDate?: string;

  @IsOptional()
  @IsDateString({}, { message: 'Ngày kết thúc hợp đồng không đúng định dạng YYYY-MM-DD' })
  endDate?: string;

  @Transform(trimOptionalString)
  @IsOptional()
  @IsString({ message: 'Nội dung hợp đồng phải là chuỗi' })
  @MinLength(10, { message: 'Nội dung hợp đồng phải có ít nhất 10 ký tự' })
  contractContent?: string;

  @IsOptional()
  @IsString()
  @IsIn(
    [
      'DRAFT',
      'PENDING_SIGN',
      'SIGNING',
      'SIGNED',
      'REJECTED',
      'EXPIRED',
      'TERMINATED',
    ],
    {
      message:
        'Trạng thái hợp đồng chỉ có thể là: DRAFT, PENDING_SIGN, SIGNING, SIGNED, REJECTED, EXPIRED, TERMINATED',
    },
  )
  status?: string = 'DRAFT';

  @ApiPropertyOptional({
    example: 2,
    description: 'Phương án thanh toán khách hàng chọn từ báo giá (khi tạo hợp đồng từ báo giá)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'selectedPaymentOption phải là số nguyên' })
  selectedPaymentOption?: number;

  @ApiPropertyOptional({
    type: () => [PaymentTermDto],
    description: 'Danh sách các đợt thanh toán (tổng phần trăm = 100%)',
  })
  @IsOptional()
  @IsArray({ message: 'paymentTerms phải là một danh sách' })
  @ValidateNested({ each: true })
  @Type(() => PaymentTermDto)
  paymentTerms?: PaymentTermDto[];
}
