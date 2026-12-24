import { requireAdmin } from "@/lib/auth";
import { handle, json } from "@/lib/http";

export const GET = handle(async () => {
  const admin = await requireAdmin();
  return json({
    admin: {
      id: admin.adminId,
      email: admin.email,
      role: admin.role,
      companyId: admin.companyId,
    },
  });
});
