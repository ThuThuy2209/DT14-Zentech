import { IsIn } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { FilterReportDto } from './filter-report.dto.js';

export const ExportReportType = {
  OVERVIEW: 'OVERVIEW',
  INVOICES: 'INVOICES',
  RECEIVABLES: 'RECEIVABLES',
  CONTRACTS: 'CONTRACTS',
  LEGAL_OBLIGATIONS: 'LEGAL_OBLIGATIONS',
} as const;

// typeof ExportReportType -> { readonly PDF: 'pdf'; readonly EXCEL: 'xlsx'; readonly CSV: 'csv' }
// keyof typeof ExportReportType -> 'PDF' | 'EXCEL' | 'CSV'
//  object[key] -> value
export type ExportReportTypeValue =
  (typeof ExportReportType)[keyof typeof ExportReportType];

export class ExportReportDto extends FilterReportDto {
  @ApiProperty({
    description: 'Loại báo cáo cần xuất ra file Excel (.xlsx)',
    enum: Object.values(ExportReportType),
    example: ExportReportType.OVERVIEW,
  })
  @IsIn(Object.values(ExportReportType), {
    message: `reportType phải là một trong các giá trị: ${Object.values(ExportReportType).join(', ')}`,
  })
  reportType: ExportReportTypeValue;
}
