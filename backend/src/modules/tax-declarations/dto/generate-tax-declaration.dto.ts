import {
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export enum TaxPeriodType {
  QUARTER = 'QUARTER', // quý
  MONTH = 'MONTH',
  YEAR = 'YEAR',
}

export class GenerateTaxDeclarationDto {
  @IsOptional()
  @IsEnum(TaxPeriodType, {
    message: 'Kỳ tính thuế phải là QUARTER, MONTH hoặc YEAR',
  })
  periodType?: TaxPeriodType = TaxPeriodType.QUARTER;

  @IsInt({ message: 'Giá trị kỳ phải là số nguyên' })
  @Min(1, { message: 'Kỳ nhỏ nhất là 1' })
  @Max(12, { message: 'Kỳ lớn nhất là 12' })
  periodValue!: number;

  @IsInt({ message: 'Năm phải là số nguyên' })
  @Min(2000, { message: 'Năm không hợp lệ' })
  @Max(2100, { message: 'Năm không hợp lệ' })
  year!: number;

  @IsOptional()
  @IsNumber({}, { message: 'Thuế khấu trừ kỳ trước phải là số hợp lệ' })
  @Min(0, { message: 'Thuế khấu trừ kỳ trước không được âm' })
  item22PreviousDeduction?: number;

  @IsOptional()
  @IsString({ message: 'Ghi chú phải là chuỗi ký tự' })
  notes?: string;
}
