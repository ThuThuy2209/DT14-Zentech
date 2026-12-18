import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, MinLength } from 'class-validator';

export class LoginDto {
  @ApiPropertyOptional({
    example: '0319002001',
    description: 'Mã số thuế doanh nghiệp (ưu tiên cho trang Doanh nghiệp)',
  })
  @IsOptional()
  @IsString()
  taxCode?: string;

  @ApiPropertyOptional({
    example: '0319002001',
    description: 'Mã số thuế, tên đăng nhập hoặc email',
  })
  @IsOptional()
  @IsString()
  usernameOrEmail?: string;

  @ApiProperty({
    example: 'Minh@2026',
    description: 'Mật khẩu',
  })
  @IsNotEmpty({ message: 'Mật khẩu không được để trống' })
  @MinLength(6, { message: 'Mật khẩu phải có ít nhất 6 ký tự' })
  password!: string;
}
