import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RejectApprovalDto {
  @ApiProperty({
    description: 'Lý do từ chối phê duyệt (bắt buộc theo RULE11 / FR-110)',
    example: 'Số tiền công nợ chưa khớp với chứng từ thanh toán mới nhất',
  })
  @IsString({ message: 'Lý do từ chối phải là chuỗi' })
  @IsNotEmpty({ message: 'Vui lòng nhập lý do từ chối phê duyệt' })
  @MaxLength(2000, { message: 'Lý do từ chối tối đa 2000 ký tự' })
  rejectionReason: string;
}
