import { NestFactory, Reflector } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule, ObserveInstrument } from './app.module.js';
import { AllExceptionsFilter } from './common/filters/http-exception.filter.js';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard.js';
import { RolesGuard } from './common/guards/roles.guard.js';
import { securityHeadersMiddleware } from './common/middleware/security-headers.middleware.js';
import { ConfigService } from '@nestjs/config';
import type { AppConfig } from './config/configuration.js';

// Fix serialization lỗi: "Do not know how to serialize a BigInt" cho toàn ứng dụng
(BigInt.prototype as any).toJSON = function () {
  const intVal = Number(this);
  return Number.isSafeInteger(intVal) ? intVal : this.toString();
};

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    instrument: ObserveInstrument,
  });

  const configService = app.get(ConfigService<AppConfig, true>);
  const corsOrigins = configService.get('app.corsOrigins', { infer: true });
  const isProduction = configService.get('app.isProduction', { infer: true });
  const port = configService.get('app.port', { infer: true });

  // 1. Bảo mật HTTP cơ bản (ẩn công nghệ máy chủ & thêm OWASP Security Headers)
  app.disable('x-powered-by');
  app.use(securityHeadersMiddleware);

  // 2. Enable CORS for web and mobile client (chặn phản chiếu domain lạ khi chạy production mà chưa set CORS_ORIGINS)
  app.enableCors({
    origin:
      corsOrigins.length > 0
        ? corsOrigins
        : [/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/],
    credentials: true,
  });

  // 3. KHÔNG mở static /uploads/ công khai để tránh lộ chứng từ chéo giữa 20 doanh nghiệp (Multi-Tenant).
  // Mọi tài liệu/hóa đơn đều tải an toàn qua GET /api/v1/documents/:id/download có JwtAuthGuard + kiểm tra companyId.

  // 4. Set global prefix api/v1
  app.setGlobalPrefix('api/v1');

  // 4. Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  );

  // 5. Standard Exception Filter
  app.useGlobalFilters(new AllExceptionsFilter(isProduction));

  // 6.config authentication & RBAC globally
  const reflector = app.get(Reflector);
  app.useGlobalGuards(new JwtAuthGuard(reflector), new RolesGuard(reflector));

  // 7. Swagger Documentation
  const swaggerConfig = new DocumentBuilder()
    .setTitle('OPC SmartOffice API')
    .setDescription('All Modules APIs')
    .setVersion('1.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        in: 'header',
      },
      'token',
    )
    .addSecurityRequirements('token')
    .build();

  const documentFactory = () =>
    SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, documentFactory, {
    swaggerOptions: {
      persistAuthorization: true,
      docExpansion: 'none',
      filter: true,
    },
  });

  // 8. Start server
  await app.listen(port);
  console.log(
    `[OPC SmartOffice Backend] Đang chạy tại http://localhost:${port}/api/v1`,
  );
  console.log(`[Swagger UI] Sẵn sàng tại http://localhost:${port}/api/docs`);
}
await bootstrap();
