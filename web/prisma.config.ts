import "dotenv/config";
import { defineConfig } from "prisma/config";

// Migrations ALAG DB user se chalti hain (PRD 7.4 #26).
// App runtime DATABASE_URL (kam ikhtiyar wala user) use karta hai — dekhein src/lib/db.ts
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL || "",
  },
});
