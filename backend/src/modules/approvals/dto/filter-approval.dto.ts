import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { ApprovalStatus } from '../../../common/constants/status.constant.js';

export class FilterApprovalDto {
  @ApiPropertyOptional({
    description: 'Lọc theo trạng thái phê duyệt',
    enum: Object.values(ApprovalStatus),
  })
  @IsOptional()
  @IsIn(Object.values(ApprovalStatus), {
    message: `Trạng thái phải là một trong các giá trị: ${Object.values(ApprovalStatus).join(', ')}`,
  })
  status?: string;

  @ApiPropertyOptional({
    description: 'Lọc theo loại nội dung cần duyệt (vd: TAX_DECLARATION, DEBT_REMINDER, EMAIL_DRAFT)',
  })
  @IsOptional()
  @IsString({ message: 'approvalType phải là chuỗi' })
  approvalType?: string;

  @ApiPropertyOptional({
    description: 'Tìm kiếm theo tiêu đề hoặc nội dung yêu cầu phê duyệt',
  })
  @IsOptional()
  @IsString({ message: 'Từ khóa tìm kiếm phải là chuỗi' })
  search?: string;

  @ApiPropertyOptional({ description: 'Trang hiện tại', default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'page phải là số nguyên' })
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ description: 'Số bản ghi mỗi trang', default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'limit phải là số nguyên' })
  @Min(1)
  @Max(100)
  limit?: number = 20;
}
