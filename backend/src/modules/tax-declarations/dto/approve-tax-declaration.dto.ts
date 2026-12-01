import { IsIn, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class ApproveTaxDeclarationDto {
  @IsNotEmpty({ message: 'Quyết định phê duyệt không được để trống' })
  @IsIn(['APPROVED', 'REJECTED'], {
    message: 'Trạng thái phê duyệt chỉ có thể là APPROVED hoặc REJECTED',
  })
  status!: 'APPROVED' | 'REJECTED';

  @IsOptional()
  @IsString({ message: 'Ghi chú phải là chuỗi ký tự' })
  notes?: string;

  @IsOptional()
  @IsString({ message: 'Lý do từ chối phải là chuỗi ký tự' })
  rejectionReason?: string;
}
