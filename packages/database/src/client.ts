import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Load root .env if not already loaded in process environment
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config();

const globalForPrisma = globalThis as unknown as { __twiggyPrisma?: PrismaClient };

export const prisma =
  globalForPrisma.__twiggyPrisma ??
  new PrismaClient({
    log: process.env.PRISMA_LOG_QUERIES === 'true' ? ['query', 'error', 'warn'] : ['error', 'warn'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.__twiggyPrisma = prisma;
}
