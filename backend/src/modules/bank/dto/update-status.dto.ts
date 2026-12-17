import { IsIn, IsNotEmpty } from 'class-validator';
import { RecordStatus } from '../../../common/constants/status.constant.js';

export class UpdateBankAccountStatusDto {
  @IsNotEmpty({ message: 'Trạng thái không được để trống' })
  @IsIn(Object.values(RecordStatus), {
    message: 'Trạng thái phải là ACTIVE hoặc INACTIVE',
  })
  status!: string;
}
