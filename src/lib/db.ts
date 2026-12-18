import { PrismaPg } from "@prisma/adapter-pg";
import { attachDatabasePool } from "@vercel/functions";
import { Pool } from "pg";
import { PrismaClient } from "@/generated/prisma/client";

// In development one client is kept across hot reloads. It is tied to the generated client class,
// so after `prisma generate` (new tables or columns) the stale client is replaced instead of
// failing with "cannot read properties of undefined" until the server restarts.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient; prismaClass?: typeof PrismaClient };

function createClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set. Copy .env.example to .env and fill it in.");
  // A long-running server keeps connections open between page views instead of reconnecting each time.
  if (!process.env.VERCEL) return new PrismaClient({ adapter: new PrismaPg({ connectionString, idleTimeoutMillis: 5 * 60_000 }) });
  // On Vercel many copies of the site share the database, so each holds few connections and gives
  // them up quickly, also when it is about to be paused.
  const pool = new Pool({ connectionString, max: 5, idleTimeoutMillis: 5_000, connectionTimeoutMillis: 10_000 });
  attachDatabasePool(pool);
  return new PrismaClient({ adapter: new PrismaPg(pool) });
}

const cached = globalForPrisma.prismaClass === PrismaClient ? globalForPrisma.prisma : undefined;
if (!cached && globalForPrisma.prisma) void globalForPrisma.prisma.$disconnect().catch(() => {});

export const db = cached ?? createClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
  globalForPrisma.prismaClass = PrismaClient;
}
