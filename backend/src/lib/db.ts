import { Prisma } from '@prisma/client';

export function isPostgres(): boolean {
  const url = process.env.DATABASE_URL ?? '';
  return url.startsWith('postgresql://') || url.startsWith('postgres://');
}

/** Case-insensitive contains on PostgreSQL; default contains on SQLite. */
export function contains(value: string): { contains: string; mode?: 'insensitive' } {
  return isPostgres()
    ? { contains: value, mode: 'insensitive' }
    : { contains: value };
}

export function asStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === 'string');
  }
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
    } catch {
      return [];
    }
  }
  return [];
}

export function toJsonArray(value: string[]): Prisma.InputJsonValue {
  return value;
}
