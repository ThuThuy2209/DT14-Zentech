import { SetMetadata } from '@nestjs/common';
import { UserRole } from '../constants/status.constant.js';

export type UserRoleValue = (typeof UserRole)[keyof typeof UserRole];

export const ROLES_KEY = 'roles';
export const Roles = (...roles: UserRoleValue[]) =>
  SetMetadata(ROLES_KEY, roles);
