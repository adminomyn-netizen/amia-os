// Cảnh báo chuông "lead cột Mới quá SLA chưa liên hệ" (0430, Sếp chốt 24/12/2026). Phần THUẦN, có test (tests/lead-sla-nguoi-nhan.test.ts).
// Ai nhận: người đang giữ lead, người theo dõi của chi nhánh (lead_nguoi_theo_doi), và vai Chủ (giám đốc). Người gắn một chi nhánh chỉ thấy lead
// của chi nhánh đó (như Hộp Lead lọc theo chi nhánh), để bấm vào là thấy đúng các lead trong cảnh báo.

export type LeadQuaSla = { id: string; ma: string | null; ho_ten: string | null; owner_id: string | null; chi_nhanh_id: string; giai_doan_luc: string };
export type NguoiNhanCanhBao = { nhanVienId?: string; vaiTro: string; chiNhanhId: string | null };

/** Lead quá SLA mà người này phải nhận cảnh báo + đường dẫn Hộp Lead lọc đúng các lead đó. Không có lead nào thì null. */
export function canhBaoLeadSlaCho(ds: LeadQuaSla[], nd: NguoiNhanCanhBao, cnTheoDoi: readonly string[], slaPhut: number) {
  const theoDoi = new Set(cnTheoDoi), laChu = nd.vaiTro === "chu";
  const cua = ds.filter((l) => (!nd.chiNhanhId || l.chi_nhanh_id === nd.chiNhanhId) && (laChu || theoDoi.has(l.chi_nhanh_id) || (!!nd.nhanVienId && l.owner_id === nd.nhanVienId)));
  if (!cua.length) return null;
  const cuaToi = cua.filter((l) => !!nd.nhanVienId && l.owner_id === nd.nhanVienId).length;
  // Chỉ có lead của chính mình → lọc "Của tôi"; theo dõi đúng một chi nhánh (không phải Chủ) → lọc chi nhánh đó; còn lại xem hết lead quá hạn trong phạm vi.
  const cnCua = [...new Set(cua.map((l) => l.chi_nhanh_id))];
  const u = new URLSearchParams({ sla: "qua" });
  if (cuaToi === cua.length && !laChu && !cnCua.some((c) => theoDoi.has(c))) u.set("pt", "toi");
  else if (!laChu && !nd.chiNhanhId && cnCua.length === 1) u.set("cn", cnCua[0]);
  const moi = [...cua].sort((a, b) => b.giai_doan_luc.localeCompare(a.giai_doan_luc))[0];
  const nhan = `${cua.length} lead mới quá ${slaPhut} phút (giờ mở cửa) chưa liên hệ${cuaToi && cuaToi < cua.length ? `, ${cuaToi} lead của bạn` : cuaToi ? " (lead của bạn)" : ""} · mới nhất: ${moi.ho_ten || moi.ma || "lead"}`;
  return { ma: "leadsla" as const, nhan, href: `/marketing/lead?${u}`, so: cua.length, cuaToi };
}
