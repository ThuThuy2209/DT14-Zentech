import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class SendApprovalEmailDto {
  @ApiPropertyOptional({
    description:
      'Email người nhận (chỉ dùng khi bản ghi phê duyệt chưa có EmailLog gắn sẵn)',
  })
  @IsOptional()
  @IsEmail({}, { message: 'Email người nhận không hợp lệ' })
  @MaxLength(255, { message: 'Email người nhận tối đa 255 ký tự' })
  recipient?: string;

  @ApiPropertyOptional({
    description:
      'Tiêu đề email (chỉ dùng khi bản ghi phê duyệt chưa có EmailLog gắn sẵn; mặc định dùng tiêu đề yêu cầu)',
  })
  @IsOptional()
  @IsString({ message: 'Tiêu đề email phải là chuỗi' })
  @IsNotEmpty({ message: 'Tiêu đề email không được để trống' })
  @MaxLength(500, { message: 'Tiêu đề email tối đa 500 ký tự' })
  subject?: string;
}
