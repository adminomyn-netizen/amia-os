import "server-only";
import { headers } from "next/headers";
import { giaTriDauVet, HEADER_NHAT_KY } from "./nhat-ky-sua";

/** Đối số cho `.setHeader(...)` của một lệnh ghi Supabase: để nhật ký sửa/xoá (0434) biết ai làm, vì sao, từ IP nào.
 *  Dùng: `await sb().rpc(...).setHeader(...(await dauVet(nd.nhanVienId, lyDo)))`. */
export async function dauVet(nguoi: string, lyDo?: string | null): Promise<[string, string]> {
  let ip: string | null = null;
  try { ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() || null; } catch { /* ngoài request (test, cron) */ }
  return [HEADER_NHAT_KY, giaTriDauVet(nguoi, lyDo, ip)];
}
