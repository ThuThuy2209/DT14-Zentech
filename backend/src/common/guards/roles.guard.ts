import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '../constants/status.constant.js';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';
import {
  ROLES_KEY,
  type UserRoleValue,
} from '../decorators/roles.decorator.js';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      throw new ForbiddenException(
        'Bạn không có quyền truy cập chức năng này!',
      );
    }

    const requiredRoles = this.reflector.getAllAndOverride<
      UserRoleValue[] | undefined
    >(ROLES_KEY, [context.getHandler(), context.getClass()]);

    if (requiredRoles && requiredRoles.length > 0) {
      // có role nhưng k nằm trong ds role cho phép
      if (!requiredRoles.includes(user.role)) {
        throw new ForbiddenException(
          'Bạn không có quyền truy cập chức năng này!',
        );
      }
      return true;
    }

    // Default-deny: mọi route không gắn @Roles() được coi là API nghiệp vụ doanh nghiệp
    if (user.role !== UserRole.COMPANY_ADMIN || !user.companyId) {
      throw new ForbiddenException(
        'Chỉ tài khoản doanh nghiệp mới có quyền truy cập API nghiệp vụ này!',
      );
    }

    return true;
  }
}
