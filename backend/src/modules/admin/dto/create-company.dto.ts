import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import {
  REGEX_ADDRESS,
  REGEX_ORG_NAME,
  REGEX_PERSON_NAME,
  REGEX_PHONE_VN,
  REGEX_TAX_CODE,
} from '../../../common/constants/regex.constant.js';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const trimOptionalString = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
};

export class CreateCompanyDto {
  @ApiProperty({ example: 'Công ty TNHH MTV ABC Tech' })
  @Transform(trimString)
  @IsNotEmpty({ message: 'Tên doanh nghiệp không được để trống' })
  @IsString({ message: 'Tên doanh nghiệp phải là chuỗi ký tự' })
  @MinLength(3, { message: 'Tên doanh nghiệp phải có ít nhất 3 ký tự' })
  @MaxLength(255, { message: 'Tên doanh nghiệp tối đa 255 ký tự' })
  @Matches(REGEX_ORG_NAME, {
    message:
      'Tên doanh nghiệp không hợp lệ (phải có chữ cái, không chứa ký tự đặc biệt lạ)',
  })
  companyName!: string;

  @ApiProperty({ example: '0319002021' })
  @Transform(trimString)
  @IsNotEmpty({ message: 'Mã số thuế không được để trống' })
  @IsString({ message: 'Mã số thuế phải là chuỗi ký tự' })
  @Matches(REGEX_TAX_CODE, {
    message:
      'Mã số thuế không hợp lệ (phải gồm 10 chữ số hoặc 13 chữ số dạng 0123456789-001)',
  })
  taxCode!: string;

  @ApiPropertyOptional({ example: '123 Nguyễn Huệ, Quận 1, TP.HCM' })
  @Transform(trimOptionalString)
  @IsOptional()
  @IsString({ message: 'Địa chỉ phải là chuỗi ký tự' })
  @MinLength(5, { message: 'Địa chỉ phải có ít nhất 5 ký tự' })
  @MaxLength(500, { message: 'Địa chỉ tối đa 500 ký tự' })
  @Matches(REGEX_ADDRESS, {
    message: 'Địa chỉ không hợp lệ',
  })
  address?: string;

  @ApiPropertyOptional({ example: 'contact@abctech.example' })
  @Transform(trimOptionalString)
  @IsOptional()
  @IsEmail({}, { message: 'Email doanh nghiệp không hợp lệ' })
  @MaxLength(150, { message: 'Email tối đa 150 ký tự' })
  email?: string;

  @ApiPropertyOptional({ example: '02835122021' })
  @Transform(trimOptionalString)
  @IsOptional()
  @IsString({ message: 'Số điện thoại phải là chuỗi ký tự' })
  @Matches(REGEX_PHONE_VN, {
    message:
      'Số điện thoại không hợp lệ (phải bắt đầu bằng 0 hoặc +84 và gồm 10-11 chữ số)',
  })
  phone?: string;

  @ApiPropertyOptional({ example: 'Nguyễn Văn A' })
  @Transform(trimOptionalString)
  @IsOptional()
  @IsString({ message: 'Tên người đại diện phải là chuỗi ký tự' })
  @MinLength(2, { message: 'Tên người đại diện phải có ít nhất 2 ký tự' })
  @MaxLength(150, { message: 'Người đại diện tối đa 150 ký tự' })
  @Matches(REGEX_PERSON_NAME, {
    message: 'Tên người đại diện chỉ được chứa chữ cái và khoảng trắng',
  })
  representative?: string;

  @ApiPropertyOptional({ example: 'abc.tech' })
  @Transform(trimOptionalString)
  @IsOptional()
  @IsString({ message: 'Tên đăng nhập phải là chuỗi ký tự' })
  @Matches(/^[a-zA-Z0-9._-]{3,50}$/, {
    message:
      'Tên đăng nhập chỉ được chứa chữ không dấu, số, dấu chấm, gạch dưới hoặc gạch nối (3-50 ký tự)',
  })
  username?: string;

  @ApiProperty({ example: 'Abc@2026', description: 'Mật khẩu đăng nhập của doanh nghiệp' })
  @IsNotEmpty({ message: 'Mật khẩu không được để trống' })
  @MinLength(6, { message: 'Mật khẩu phải có ít nhất 6 ký tự' })
  password!: string;
}
