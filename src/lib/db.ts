import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

// In development one client is kept across hot reloads. It is tied to the generated client class,
// so after `prisma generate` (new tables or columns) the stale client is replaced instead of
// failing with "cannot read properties of undefined" until the server restarts.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient; prismaClass?: typeof PrismaClient };

function createClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set. Copy .env.example to .env and fill it in.");
  // A long-running server keeps connections open between page views instead of reconnecting after the
  // driver's default 10 seconds. Serverless functions keep that default, so paused ones hold few connections.
  return new PrismaClient({ adapter: new PrismaPg({ connectionString, ...(process.env.VERCEL ? {} : { idleTimeoutMillis: 5 * 60_000 }) }) });
}

const cached = globalForPrisma.prismaClass === PrismaClient ? globalForPrisma.prisma : undefined;
if (!cached && globalForPrisma.prisma) void globalForPrisma.prisma.$disconnect().catch(() => {});

export const db = cached ?? createClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
  globalForPrisma.prismaClass = PrismaClient;
}
