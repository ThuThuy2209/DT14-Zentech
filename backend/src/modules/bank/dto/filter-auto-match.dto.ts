import { IsBoolean, IsInt, IsOptional, Min } from 'class-validator';
import { Transform, Type } from 'class-transformer';

export class FilterAutoMatchDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'ID đợt sao kê phải là số nguyên' })
  @Min(1, { message: 'ID đợt sao kê không hợp lệ' })
  statementId?: number;

  @IsOptional()
  @Transform(({ value }) => {
    if (value === true || value === 'true' || value === '1') return true;
    if (value === false || value === 'false' || value === '0') return false;
    return value;
  })
  @IsBoolean({
    message: 'includeUnmatched phải là giá trị boolean (true/false)',
  })
  includeUnmatched?: boolean = false;
}
