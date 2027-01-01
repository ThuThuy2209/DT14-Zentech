import { DEFAULT_AI_SERVICE_URL } from '../common/utils/ai-service.util.js';

export interface AppConfig {
  app: {
    nodeEnv: string;
    isProduction: boolean;
    isDevelopment: boolean;
    port: number;
    corsOrigins: string[];
  };
  database: {
    databaseUrl: string;
  };
  jwt: {
    jwtSecret: string;
  };
  ai: {
    aiServiceUrl: string;
  };
  mail: {
    emailEncryptionKey?: string;
  };
  observe: {
    observeAppKey?: string;
    observeAppSecret?: string;
  };
}

// Biến bắt buộc: thiếu thì dừng server ngay lúc khởi động, báo rõ thiếu biến nào
const requireEnv = (key: string): string => {
  const value = process.env[key]?.trim();
  if (!value) {
    throw new Error(
      `Thiếu biến môi trường ${key} (xem mẫu trong backend/.env.example)`,
    );
  }
  return value;
};

// Kiểm tra cổng mạng hợp lệ (1 - 65535) ngay khi khởi động, tránh lọt NaN
const parsePort = (key: string, defaultPort: number): number => {
  const raw = process.env[key]?.trim();
  if (!raw) return defaultPort;

  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(
      `Biến môi trường ${key} không hợp lệ: "${raw}" (phải là số nguyên từ 1 đến 65535)`,
    );
  }
  return port;
};

export const configuration = (): AppConfig => {
  const nodeEnv = process.env.NODE_ENV?.trim() || 'development';
  const isProduction = nodeEnv === 'production';

  const rawCorsOrigins = isProduction
    ? requireEnv('CORS_ORIGINS')
    : process.env.CORS_ORIGINS || '';

  const corsOrigins = rawCorsOrigins
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (isProduction && corsOrigins.length === 0) {
    throw new Error(
      'Biến môi trường CORS_ORIGINS không được để trống ở production',
    );
  }

  return {
    app: {
      nodeEnv,
      isProduction,
      isDevelopment: nodeEnv === 'development',
      port: parsePort('PORT', 8080),
      corsOrigins,
    },
    database: {
      databaseUrl: requireEnv('DATABASE_URL'),
    },
    jwt: {
      jwtSecret: requireEnv('JWT_SECRET'),
    },
    ai: {
      aiServiceUrl:
        process.env.AI_SERVICE_URL?.trim() || DEFAULT_AI_SERVICE_URL,
    },
    mail: {
      emailEncryptionKey: process.env.EMAIL_ENCRYPTION_KEY?.trim() || undefined,
    },
    observe: {
      observeAppKey: process.env.OBSERVE_APP_KEY?.trim() || undefined,
      observeAppSecret: process.env.OBSERVE_APP_SECRET?.trim() || undefined,
    },
  };
};

export default configuration;
