import {
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import {
  REGEX_ASCII_CODE,
  REGEX_ORG_NAME,
  REGEX_TAX_CODE,
} from '../../../common/constants/regex.constant.js';

const trimOptionalString = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
};

export class UpdatePurchaseInvoiceDto {
  @Transform(trimOptionalString)
  @IsOptional()
  @IsString({ message: 'Tên nhà cung cấp phải là chuỗi' })
  @MinLength(3, { message: 'Tên nhà cung cấp phải có ít nhất 3 ký tự' })
  @MaxLength(200, { message: 'Tên nhà cung cấp tối đa 200 ký tự' })
  @Matches(REGEX_ORG_NAME, {
    message:
      'Tên nhà cung cấp không hợp lệ (phải có chữ cái, không chứa dấu phẩy hoặc ký tự đặc biệt lạ)',
  })
  supplierName?: string;

  @Transform(trimOptionalString)
  @IsOptional()
  @IsString({ message: 'Số hóa đơn phải là chuỗi' })
  @MinLength(2, { message: 'Số hóa đơn phải có ít nhất 2 ký tự' })
  @MaxLength(100, { message: 'Số hóa đơn tối đa 100 ký tự' })
  @Matches(REGEX_ASCII_CODE, {
    message:
      'Số hóa đơn chỉ được chứa chữ cái không dấu, chữ số và các ký tự -, _, /',
  })
  invoiceNumber?: string;

  @Transform(trimOptionalString)
  @IsOptional()
  @IsString({ message: 'Mã số thuế người bán phải là chuỗi' })
  @Matches(REGEX_TAX_CODE, {
    message:
      'Mã số thuế người bán không hợp lệ (phải gồm 10 chữ số hoặc 13 chữ số dạng 0123456789-001)',
  })
  sellerTaxCode?: string;

  @Transform(trimOptionalString)
  @IsOptional()
  @IsString({ message: 'Mã số thuế người mua phải là chuỗi' })
  @Matches(REGEX_TAX_CODE, {
    message:
      'Mã số thuế người mua không hợp lệ (phải gồm 10 chữ số hoặc 13 chữ số dạng 0123456789-001)',
  })
  buyerTaxCode?: string;

  @IsOptional()
  @IsDateString({}, { message: 'Ngày lập hóa đơn không đúng định dạng YYYY-MM-DD' })
  invoiceDate?: string;

  @IsOptional()
  @IsDateString({}, { message: 'Hạn thanh toán không đúng định dạng YYYY-MM-DD' })
  dueDate?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'Tiền hàng chưa thuế phải là số' })
  @Min(0, { message: 'Tiền hàng chưa thuế không được âm' })
  subtotal?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'Tiền thuế GTGT phải là số' })
  @Min(0, { message: 'Tiền thuế GTGT không được âm' })
  taxAmount?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'Tổng tiền thanh toán phải là số' })
  @Min(0, { message: 'Tổng tiền thanh toán không được âm' })
  totalAmount?: number;

  @IsOptional()
  @IsString({ message: 'Trạng thái trùng lặp phải là chuỗi' })
  @IsIn(['VALID', 'DUPLICATE'], {
    message: 'Trạng thái trùng lặp chỉ có thể là VALID hoặc DUPLICATE',
  })
  duplicateStatus?: string;

  @IsOptional()
  @IsString({ message: 'Trạng thái mã số thuế phải là chuỗi' })
  @IsIn(['MATCHED', 'MISMATCHED'], {
    message: 'Trạng thái mã số thuế chỉ có thể là MATCHED hoặc MISMATCHED',
  })
  buyerTaxStatus?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'documentId phải là số nguyên' })
  documentId?: number;
}
