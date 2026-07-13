import jwt, { SignOptions } from 'jsonwebtoken';
import { Role } from '@prisma/client';

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-in-production';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

export interface JwtPayload {
  userId: string;
  email: string;
  role: Role;
}

export function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN as SignOptions['expiresIn'] });
}

export function verifyToken(token: string): JwtPayload {
  return jwt.verify(token, JWT_SECRET) as JwtPayload;
}

export const STAFF_ROLES: Role[] = [Role.ADMIN, Role.MANAGER, Role.MECHANIC, Role.RECEPTIONIST];
export const ADMIN_ROLES: Role[] = [Role.ADMIN, Role.MANAGER];

export function hasStaffAccess(role: Role): boolean {
  return STAFF_ROLES.includes(role);
}

export function hasAdminAccess(role: Role): boolean {
  return ADMIN_ROLES.includes(role);
}

export function canManageInventory(role: Role): boolean {
  return (['ADMIN', 'MANAGER'] as Role[]).includes(role);
}

export function canManageEmployees(role: Role): boolean {
  return role === Role.ADMIN;
}

export function canManageRepairs(role: Role): boolean {
  return (['ADMIN', 'MANAGER', 'MECHANIC'] as Role[]).includes(role);
}

export function canViewReports(role: Role): boolean {
  return (['ADMIN', 'MANAGER'] as Role[]).includes(role);
}
