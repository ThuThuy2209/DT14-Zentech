import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, MinLength } from 'class-validator';

export class AdminLoginDto {
  @ApiPropertyOptional({
    example: 'admin',
    description: 'Tên đăng nhập Super Admin',
  })
  @IsOptional()
  @IsString()
  username?: string;

  @ApiPropertyOptional({
    example: 'admin',
    description: 'Tên đăng nhập hoặc email Super Admin',
  })
  @IsOptional()
  @IsString()
  usernameOrEmail?: string;

  @ApiProperty({
    example: 'Admin@123',
    description: 'Mật khẩu Super Admin',
  })
  @IsNotEmpty({ message: 'Mật khẩu không được để trống' })
  @MinLength(6, { message: 'Mật khẩu phải có ít nhất 6 ký tự' })
  password!: string;
}
