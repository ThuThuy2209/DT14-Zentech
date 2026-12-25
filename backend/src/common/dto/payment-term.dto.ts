import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class PaymentTermDto {
  @ApiProperty({ example: 1, description: 'Số thứ tự đợt thanh toán (1, 2, 3...)' })
  @Type(() => Number)
  @IsInt({ message: 'Số đợt thanh toán phải là số nguyên' })
  @Min(1, { message: 'Số đợt thanh toán phải từ 1 trở lên' })
  installment: number;

  @ApiProperty({ example: 30, description: 'Phần trăm thanh toán của đợt (1 - 100)' })
  @Type(() => Number)
  @IsNumber({}, { message: 'Phần trăm đợt thanh toán phải là số' })
  @Min(0.01, { message: 'Phần trăm mỗi đợt phải lớn hơn 0%' })
  @Max(100, { message: 'Phần trăm mỗi đợt tối đa 100%' })
  percentage: number;

  @ApiPropertyOptional({
    example: 'Tạm ứng ngay khi ký hợp đồng',
    description: 'Mô tả điều kiện / mốc thanh toán của đợt',
  })
  @IsOptional()
  @IsString({ message: 'Mô tả đợt thanh toán phải là chuỗi ký tự' })
  @MaxLength(255, { message: 'Mô tả đợt thanh toán tối đa 255 ký tự' })
  description?: string;

  @ApiPropertyOptional({
    example: '2026-12-30',
    description: 'Ngày thanh toán dự kiến của đợt (YYYY-MM-DD)',
  })
  @IsOptional()
  @IsDateString({}, { message: 'Ngày thanh toán đợt không đúng định dạng YYYY-MM-DD' })
  dueDate?: string;
}

export class PaymentOptionDto {
  @ApiPropertyOptional({ example: 1, description: 'Số thứ tự phương án (1, 2, 3...)' })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Số phương án phải là số nguyên' })
  @Min(1, { message: 'Số phương án phải từ 1 trở lên' })
  optionIndex?: number;

  @ApiProperty({
    example: 'Thanh toán 3 đợt',
    description: 'Tên phương án thanh toán hiển thị trên báo giá',
  })
  @IsNotEmpty({ message: 'Tên phương án thanh toán không được để trống' })
  @IsString({ message: 'Tên phương án phải là chuỗi ký tự' })
  @MaxLength(150, { message: 'Tên phương án tối đa 150 ký tự' })
  label: string;

  @ApiProperty({
    type: () => [PaymentTermDto],
    description: 'Danh sách các đợt trong phương án (tổng phần trăm = 100%)',
  })
  @IsArray({ message: 'terms phải là một danh sách' })
  @ArrayMinSize(1, { message: 'Mỗi phương án phải có ít nhất 1 đợt thanh toán' })
  @ValidateNested({ each: true })
  @Type(() => PaymentTermDto)
  terms: PaymentTermDto[];
}
