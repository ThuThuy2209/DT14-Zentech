import { IsEmail, IsOptional, IsString, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';

const trimOptionalString = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
};

export class ApproveReminderDto {
  @Transform(trimOptionalString)
  @IsOptional()
  @IsString({ message: 'Tiêu đề email phải là chuỗi' })
  @MaxLength(255, { message: 'Tiêu đề email tối đa 255 ký tự' })
  subject?: string;

  @Transform(trimOptionalString)
  @IsOptional()
  @IsString({ message: 'Nội dung email phải là chuỗi' })
  content?: string;

  @Transform(trimOptionalString)
  @IsOptional()
  @IsEmail({}, { message: 'Email người nhận không đúng định dạng' })
  @MaxLength(150, { message: 'Email người nhận tối đa 150 ký tự' })
  recipient?: string;
}
