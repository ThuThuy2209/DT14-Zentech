import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import type { AppConfig } from '../../../config/configuration.js';
import { PrismaService } from '../../../prisma/prisma.service.js';
import {
  RecordStatus,
  UserRole,
} from '../../../common/constants/status.constant.js';

export interface JwtPayload {
  sub: number;
  username: string;
  email: string;
  role: string;
  companyId: number | null;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly prisma: PrismaService,
    configService: ConfigService<AppConfig>,
  ) {
    const jwtSecret = configService.get('jwt.jwtSecret', { infer: true });
    if (!jwtSecret) {
      throw new Error('JWT_SECRET is not defined in environment variables');
    }
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: jwtSecret,
    });
  }

  async validate(payload: JwtPayload) {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        username: true,
        email: true,
        fullName: true,
        role: true,
        companyId: true,
        status: true,
        company: {
          select: {
            id: true,
            companyName: true,
            taxCode: true,
            status: true,
          },
        },
      },
    });

    if (!user || user.status !== RecordStatus.ACTIVE) {
      throw new UnauthorizedException(
        'Tài khoản không tồn tại hoặc đã bị khóa!',
      );
    }

    // nếu role k phải admin
    if (user.role !== UserRole.SUPER_ADMIN) {
      // phải có role doanh nghiệp cụ thể
      if (user.role !== UserRole.COMPANY_ADMIN) {
        throw new UnauthorizedException('Vai trò tài khoản không hợp lệ!');
      }

      // phải có công ty
      if (!user.company) {
        throw new UnauthorizedException(
          'Tài khoản chưa được gán với doanh nghiệp nào!',
        );
      }

      // trạng thái doanh nghiệp phải hoạt động
      if (user.company.status !== RecordStatus.ACTIVE) {
        throw new UnauthorizedException(
          'Tài khoản doanh nghiệp hiện đang bị khóa!',
        );
      }
    }

    return user;
  }
}
