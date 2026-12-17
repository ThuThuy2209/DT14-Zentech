import { IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class UploadDocumentDto {
  @IsOptional()
  @IsString({ message: 'Tên tài liệu phải là chuỗi' })
  @MaxLength(255, { message: 'Tên tài liệu tối đa 255 ký tự' })
  documentName?: string;

  @IsOptional()
  @IsString({ message: 'Loại tài liệu phải là chuỗi' })
  @MaxLength(50, { message: 'Loại tài liệu tối đa 50 ký tự' })
  documentType?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'ID email đính kèm phải là số nguyên' })
  @Min(1)
  emailMessageId?: number;
}
