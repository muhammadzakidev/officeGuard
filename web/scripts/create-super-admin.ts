import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import argon2 from "argon2";
import { PrismaClient } from "../src/generated/prisma/client";

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  const password = process.argv[3];
  if (!email || !password || password.length < 12) {
    console.error("Usage: tsx scripts/create-super-admin.ts <email> <password(12+ chars)>");
    process.exit(1);
  }
  const adapter = new PrismaPg({ connectionString: process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL! });
  const db = new PrismaClient({ adapter });
  try {
    const hash = await argon2.hash(password, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 1,
    });
    const admin = await db.admin.upsert({
      where: { email },
      update: { passwordHash: hash, role: "SUPER_ADMIN", companyId: null },
      create: { email, passwordHash: hash, role: "SUPER_ADMIN", companyId: null },
      select: { id: true, email: true, role: true },
    });
    console.log("Super Admin ready:", admin);
  } finally {
    await db.$disconnect();
  }
}

main();
