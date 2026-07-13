import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

export const prisma =
  globalForPrisma.prisma ||
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

export async function verifyDatabaseConnection(): Promise<void> {
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('\n❌ Database connection failed.');
    console.error(`   DATABASE_URL: ${process.env.DATABASE_URL ?? '(not set)'}`);
    console.error(`   Error: ${message}`);
    console.error('\n   Fix: cd backend && npx prisma db push && npm run db:seed\n');
    throw error;
  }
}

export default prisma;
