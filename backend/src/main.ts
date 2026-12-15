import { NestFactory, Reflector } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule, ObserveInstrument } from './app.module.js';
import { AllExceptionsFilter } from './common/filters/http-exception.filter.js';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard.js';
import { securityHeadersMiddleware } from './common/middleware/security-headers.middleware.js';
import { ConfigService } from '@nestjs/config';

// Fix serialization lỗi: "Do not know how to serialize a BigInt" cho toàn ứng dụng
(BigInt.prototype as any).toJSON = function () {
  const intVal = Number(this);
  return Number.isSafeInteger(intVal) ? intVal : this.toString();
};

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    instrument: ObserveInstrument,
  });

  const configService = app.get(ConfigService);
  const nodeEnv = configService.get<string>('NODE_ENV', 'development');
  const isProd = nodeEnv === 'production';
  const rawOrigins = configService.get<string>('CORS_ORIGINS');
  const port = configService.get<number>('PORT', 8080);

  // 0. Ẩn thông tin framework và áp dụng HTTP Security Headers (NFR-SEC-05, NFR-SEC-06)
  app.disable('x-powered-by');
  app.use(securityHeadersMiddleware);

  // 1. Enable CORS for web and mobile client (siết chặt danh sách origin mặc định ở production)
  const corsOrigin = rawOrigins
    ? rawOrigins
        .split(',')
        .map((o) => o.trim())
        .filter(Boolean)
    : isProd
      ? ['http://localhost:3000', 'http://127.0.0.1:3000']
      : true;

  app.enableCors({
    origin: corsOrigin,
    credentials: true,
  });

  // 2. KHÔNG mở công khai thư mục /uploads/ qua static assets (NFR-SEC-05, NFR-SEC-06).
  // Toàn bộ chứng từ tài chính phải tải qua API GET /api/v1/documents/:id/download có xác thực JWT.

  // 3. Set global prefix api/v1
  app.setGlobalPrefix('api/v1');

  // 4. Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  );

  // 5. Standard Exception Filter
  app.useGlobalFilters(new AllExceptionsFilter());

  // 6.config authentication globally
  const reflector = app.get(Reflector);
  app.useGlobalGuards(new JwtAuthGuard(reflector));

  // 7. Swagger Documentation (cho phép tắt trên production qua ENABLE_SWAGGER=false)
  const enableSwagger =
    configService.get<string>('ENABLE_SWAGGER', 'true').toLowerCase() !==
    'false';
  if (enableSwagger) {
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
  }

  // 8. Start server
  await app.listen(port);
  console.log(
    `[OPC SmartOffice Backend] Đang chạy tại http://localhost:${port}/api/v1`,
  );
  if (enableSwagger) {
    console.log(`[Swagger UI] Sẵn sàng tại http://localhost:${port}/api/docs`);
  }
}
await bootstrap();
