import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import {
  type AuthenticatedTenantUser,
  requireCompanyId,
} from '../../common/utils/tenant.util.js';
import { AiAssistantService } from './ai-assistant.service.js';
import { ChatAssistantDto } from './dto/chat-assistant.dto.js';
import { FilterAiInteractionDto } from './dto/filter-ai-interaction.dto.js';

@ApiTags('AI Assistant')
@Controller('ai-assistant')
export class AiAssistantController {
  constructor(private readonly service: AiAssistantService) {}

  @ApiOperation({
    summary:
      'Hỏi đáp trợ lý AI & tra cứu pháp lý doanh nghiệp kèm dữ liệu sổ sách thực tế (FR-102 -> FR-107)',
  })
  @Post('chat')
  @HttpCode(HttpStatus.OK)
  async chat(
    @Body() dto: ChatAssistantDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.chat(dto, user?.id, requireCompanyId(user));
    return {
      success: true,
      message:
        data.source === 'AI_SERVICE'
          ? 'Xử lý câu hỏi trợ lý AI thành công'
          : 'Đã phản hồi từ dữ liệu sổ sách nội bộ (AI Service tạm thời ngoại tuyến)',
      data,
    };
  }

  @ApiOperation({
    summary: 'Lấy lịch sử tương tác AI (bảng ai_interactions) có phân trang',
  })
  @Get('interactions')
  async findAllInteractions(
    @Query() query: FilterAiInteractionDto,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.findAllInteractions(
      query,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Lấy lịch sử tương tác AI thành công',
      data,
    };
  }

  @ApiOperation({
    summary: 'Xóa toàn bộ lịch sử hội thoại chat AI của người dùng hiện tại',
  })
  @Delete('interactions')
  async clearChatHistory(@CurrentUser() user: AuthenticatedTenantUser) {
    const data = await this.service.clearChatHistory(
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Đã xóa lịch sử hội thoại AI',
      data,
    };
  }

  @ApiOperation({
    summary: 'Xóa một bản ghi lịch sử tương tác AI theo ID',
  })
  @Delete('interactions/:id')
  async removeInteraction(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedTenantUser,
  ) {
    const data = await this.service.removeInteraction(
      id,
      user?.id,
      requireCompanyId(user),
    );
    return {
      success: true,
      message: 'Xóa lịch sử tương tác AI thành công',
      data,
    };
  }
}
