import { IsInt, IsNotEmpty, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class UploadStatementDto {
  @IsNotEmpty({ message: 'Vui lòng chọn tài khoản ngân hàng (accountId)' })
  @Type(() => Number)
  @IsInt({ message: 'Mã tài khoản ngân hàng (accountId) phải là số nguyên' })
  @Min(1, { message: 'Mã tài khoản ngân hàng (accountId) không hợp lệ' })
  accountId!: number;
}
