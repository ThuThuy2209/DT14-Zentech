import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  constructor(
    private readonly isProduction: boolean = process.env.NODE_ENV ===
      'production',
  ) {}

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
      // Ghi log để xem trong Docker
      this.logger.error(
        `[${request?.method} ${request?.url}] ${exception.message}`,
        exception.stack,
      );
      // Chỉ trả chi tiết lỗi hệ thống khi đang dev
      if (!this.isProduction) {
        message = exception.message;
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
