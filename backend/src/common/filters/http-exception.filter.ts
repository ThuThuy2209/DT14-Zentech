import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { sanitizeSensitiveText } from '../utils/security-sanitize.util.js';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    let message = 'Đã có lỗi xảy ra trên hệ thống!';
    let errorCode = 'INTERNAL_SERVER_ERROR';

    if (exception instanceof HttpException) {
      const res = exception.getResponse();
      if (typeof res === 'string') {
        message = res;
      } else if (typeof res === 'object' && res !== null) {
        const resObj = res as Record<string, any>;
        message = Array.isArray(resObj.message)
          ? resObj.message.join(', ')
          : resObj.message || message;
        errorCode = resObj.errorCode || resObj.error || `HTTP_${status}`;
      }
    } else if (exception instanceof Error) {
      // Ghi log đã lọc bỏ thông tin nhạy cảm (NFR-SEC-09) để xem trong Docker
      const safeMessage = sanitizeSensitiveText(exception.message);
      const safeStack = exception.stack
        ? sanitizeSensitiveText(exception.stack)
        : undefined;
      this.logger.error(
        `[${request?.method} ${request?.url}] ${safeMessage}`,
        safeStack,
      );
      // Chỉ trả chi tiết lỗi hệ thống (đã lọc bí mật) khi đang dev
      if (process.env.NODE_ENV !== 'production') {
        message = safeMessage;
      }
    }

    response.status(status).json({
      success: false,
      errorCode,
      message,
      data: null,
    });
  }
}
