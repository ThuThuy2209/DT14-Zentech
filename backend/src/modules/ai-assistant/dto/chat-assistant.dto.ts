import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { REGEX_HAS_LETTER } from '../../../common/constants/regex.constant.js';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export const AiChatContextType = {
  GENERAL: 'GENERAL',
  LEGAL_TAX: 'LEGAL_TAX',
  ACCOUNTING: 'ACCOUNTING',
  DEBT: 'DEBT',
  INVOICE: 'INVOICE',
} as const;

export type AiChatContextTypeValue =
  (typeof AiChatContextType)[keyof typeof AiChatContextType];

export class ChatHistoryItemDto {
  @ApiProperty({
    description: "Vai trò tin nhắn trong lịch sử hội thoại ('user' hoặc 'model')",
    enum: ['user', 'model'],
    example: 'user',
  })
  @IsString({ message: 'role phải là chuỗi ký tự' })
  @IsIn(['user', 'model'], {
    message: "role chỉ chấp nhận 'user' hoặc 'model'",
  })
  role: 'user' | 'model';

  @ApiProperty({
    description: 'Nội dung tin nhắn trước đó',
    example: 'Hạn nộp tờ khai thuế GTGT theo quý là khi nào?',
  })
  @Transform(trimString)
  @IsNotEmpty({ message: 'Nội dung tin nhắn lịch sử không được để trống' })
  @IsString({ message: 'Nội dung tin nhắn lịch sử phải là chuỗi ký tự' })
  @MaxLength(4000, {
    message: 'Mỗi tin nhắn trong lịch sử tối đa 4000 ký tự',
  })
  content: string;
}

export class ChatAssistantDto {
  @ApiProperty({
    description:
      'Câu hỏi của chủ doanh nghiệp về pháp lý, thuế, kế toán TT133, hóa đơn hoặc công nợ',
    example: 'Kiểm tra giúp tôi hiện có khách hàng nào đang nợ quá hạn không?',
  })
  @Transform(trimString)
  @IsNotEmpty({ message: 'Nội dung câu hỏi không được để trống' })
  @IsString({ message: 'Nội dung câu hỏi phải là chuỗi ký tự' })
  @MinLength(2, { message: 'Nội dung câu hỏi phải có ít nhất 2 ký tự' })
  @MaxLength(2000, { message: 'Nội dung câu hỏi tối đa 2000 ký tự' })
  @Matches(REGEX_HAS_LETTER, {
    message: 'Nội dung câu hỏi phải chứa chữ cái hợp lệ',
  })
  message: string;

  @ApiPropertyOptional({
    description: 'Lịch sử đối thoại gần nhất (tối đa 20 tin nhắn) để giữ ngữ cảnh',
    type: () => [ChatHistoryItemDto],
  })
  @IsOptional()
  @IsArray({ message: 'history phải là mảng các tin nhắn' })
  @ArrayMaxSize(20, { message: 'history tối đa 20 tin nhắn gần nhất' })
  @ValidateNested({ each: true })
  @Type(() => ChatHistoryItemDto)
  history?: ChatHistoryItemDto[];

  @ApiPropertyOptional({
    description: 'Nhóm ngữ cảnh câu hỏi',
    enum: Object.values(AiChatContextType),
    default: AiChatContextType.GENERAL,
  })
  @IsOptional()
  @IsString({ message: 'contextType phải là chuỗi ký tự' })
  @IsIn(Object.values(AiChatContextType), {
    message: `contextType chỉ chấp nhận: ${Object.values(AiChatContextType).join(', ')}`,
  })
  contextType?: AiChatContextTypeValue;
}
