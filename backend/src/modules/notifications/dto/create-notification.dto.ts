import { IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateNotificationDto {
  @IsNotEmpty({ message: 'Tiêu đề thông báo không được để trống' })
  @IsString({ message: 'Tiêu đề phải là chuỗi' })
  @MaxLength(255, { message: 'Tiêu đề tối đa 255 ký tự' })
  title!: string;

  @IsOptional()
  @IsString({ message: 'Nội dung thông báo phải là chuỗi' })
  content?: string;

  @IsOptional()
  @IsString({ message: 'Loại thông báo phải là chuỗi' })
  @MaxLength(50)
  notificationType?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'referenceId phải là số nguyên' })
  @Min(1)
  referenceId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'userId phải là số nguyên' })
  @Min(1)
  userId?: number;
}
