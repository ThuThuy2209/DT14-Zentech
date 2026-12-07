import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class FilterStatementDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'ID tài khoản ngân hàng phải là số nguyên' })
  @Min(1, { message: 'ID tài khoản ngân hàng không hợp lệ' })
  accountId?: number;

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
  limit?: number = 10;
}
