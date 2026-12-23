import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export const EmailProvider = {
  GMAIL: 'GMAIL',
  OUTLOOK: 'OUTLOOK',
  CUSTOM: 'CUSTOM',
} as const;

export const PROVIDER_IMAP_DEFAULTS: Record<
  string,
  { host: string; port: number; secure: boolean }
> = {
  [EmailProvider.GMAIL]: {
    host: 'imap.gmail.com',
    port: 993,
    secure: true,
  },
  [EmailProvider.OUTLOOK]: {
    host: 'outlook.office365.com',
    port: 993,
    secure: true,
  },
};

export const PROVIDER_SMTP_DEFAULTS: Record<
  string,
  { host: string; port: number; secure: boolean }
> = {
  [EmailProvider.GMAIL]: {
    host: 'smtp.gmail.com',
    port: 587,
    secure: false,
  },
  [EmailProvider.OUTLOOK]: {
    host: 'smtp.office365.com',
    port: 587,
    secure: false,
  },
};

function trimToUndefined(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
}

export class ConnectEmailAccountDto {
  @ApiProperty({
    description:
      'Địa chỉ email hộp thư doanh nghiệp dùng chung cho cả nhận (IMAP) và gửi (SMTP)',
    example: 'ketoan@gmail.com',
  })
  @Transform(({ value }) => trimToUndefined(value))
  @IsNotEmpty({ message: 'Vui lòng nhập địa chỉ email của doanh nghiệp!' })
  @IsEmail({}, { message: 'Địa chỉ email không hợp lệ' })
  @MaxLength(150, { message: 'Địa chỉ email tối đa 150 ký tự' })
  emailAddress!: string;

  @ApiPropertyOptional({
    description:
      'Nhà cung cấp email (tự giữ theo cấu hình cũ hoặc mặc định GMAIL nếu bỏ trống)',
    enum: Object.values(EmailProvider),
  })
  @Transform(({ value }) => trimToUndefined(value))
  @IsOptional()
  @IsIn(Object.values(EmailProvider), {
    message: `Nhà cung cấp phải là một trong các giá trị: ${Object.values(EmailProvider).join(', ')}`,
  })
  provider?: string;

  @ApiProperty({
    description:
      'Mật khẩu ứng dụng (App Password) dùng chung cho cả IMAP & SMTP (bắt buộc nhập khi kết nối hoặc cập nhật)',
  })
  @Transform(({ value }) => trimToUndefined(value))
  @IsNotEmpty({ message: 'Vui lòng nhập mật khẩu ứng dụng email của doanh nghiệp!' })
  @IsString({ message: 'Mật khẩu phải là chuỗi' })
  @MaxLength(120, { message: 'Mật khẩu tối đa 120 ký tự' })
  password!: string;

  @ApiPropertyOptional({
    description:
      'Máy chủ IMAP (bắt buộc nếu chọn CUSTOM; mặc định tự điền cho GMAIL/OUTLOOK)',
    example: 'imap.gmail.com',
  })
  @Transform(({ value }) => trimToUndefined(value))
  @IsOptional()
  @IsString({ message: 'imapHost phải là chuỗi' })
  @MaxLength(120, { message: 'imapHost tối đa 120 ký tự' })
  imapHost?: string;

  @ApiPropertyOptional({
    description: 'Cổng IMAP (mặc định 993)',
    example: 993,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'imapPort phải là số nguyên' })
  @Min(1)
  @Max(65535)
  imapPort?: number;

  @ApiPropertyOptional({
    description: 'Sử dụng SSL/TLS trực tiếp cho IMAP (mặc định true)',
    default: true,
  })
  @IsOptional()
  @IsBoolean({ message: 'imapSecure phải là true hoặc false' })
  imapSecure?: boolean;

  @ApiPropertyOptional({
    description:
      'Máy chủ SMTP dùng để gửi email (mặc định tự điền cho GMAIL/OUTLOOK)',
    example: 'smtp.gmail.com',
  })
  @Transform(({ value }) => trimToUndefined(value))
  @IsOptional()
  @IsString({ message: 'smtpHost phải là chuỗi' })
  @MaxLength(120, { message: 'smtpHost tối đa 120 ký tự' })
  smtpHost?: string;

  @ApiPropertyOptional({
    description: 'Cổng SMTP (mặc định 587)',
    example: 587,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'smtpPort phải là số nguyên' })
  @Min(1)
  @Max(65535)
  smtpPort?: number;

  @ApiPropertyOptional({
    description:
      'Sử dụng SSL/TLS trực tiếp cho SMTP (mặc định true khi port 465)',
  })
  @IsOptional()
  @IsBoolean({ message: 'smtpSecure phải là true hoặc false' })
  smtpSecure?: boolean;
}
