import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { MatchStatus } from '../../../common/constants/status.constant.js';

export class FilterReconciliationDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'ID giao dịch phải là số nguyên' })
  @Min(1, { message: 'ID giao dịch không hợp lệ' })
  transactionId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'ID đợt sao kê phải là số nguyên' })
  @Min(1, { message: 'ID đợt sao kê không hợp lệ' })
  statementId?: number;

  @IsOptional()
  @IsIn(Object.values(MatchStatus), {
    message: 'Trạng thái đối chiếu không hợp lệ',
  })
  matchStatus?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'page phải là số nguyên' })
  @Min(1, { message: 'page tối thiểu là 1' })
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'limit phải là số nguyên' })
  @Min(1, { message: 'limit tối thiểu là 1' })
  @Max(100, { message: 'limit tối đa là 100' })
  limit?: number = 20;
}
