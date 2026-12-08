import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateApprovalDto {
  @ApiPropertyOptional({ description: 'Tiêu đề yêu cầu phê duyệt' })
  @IsOptional()
  @IsString({ message: 'Tiêu đề phải là chuỗi' })
  @IsNotEmpty({ message: 'Tiêu đề không được để trống' })
  @MaxLength(255, { message: 'Tiêu đề tối đa 255 ký tự' })
  title?: string;

  @ApiPropertyOptional({ description: 'Nội dung bản nháp cần duyệt' })
  @IsOptional()
  @IsString({ message: 'Nội dung phải là chuỗi' })
  @IsNotEmpty({ message: 'Nội dung không được để trống' })
  content?: string;

  @ApiPropertyOptional({ description: 'Email người nhận (nếu là bản nháp email)' })
  @IsOptional()
  @IsEmail({}, { message: 'Email người nhận không hợp lệ' })
  @MaxLength(255, { message: 'Email người nhận tối đa 255 ký tự' })
  recipient?: string;

  @ApiPropertyOptional({ description: 'Tiêu đề email (nếu là bản nháp email)' })
  @IsOptional()
  @IsString({ message: 'Tiêu đề email phải là chuỗi' })
  @IsNotEmpty({ message: 'Tiêu đề email không được để trống' })
  @MaxLength(500, { message: 'Tiêu đề email tối đa 500 ký tự' })
  subject?: string;
}
