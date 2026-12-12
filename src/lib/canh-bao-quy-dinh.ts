import "server-only";
import { sb } from "@/lib/db";
import { congNgay } from "@/lib/dinh-dang";
import { coQuyen, type CoQuyen } from "@/lib/quyen";
import { docQuyDinh } from "@/lib/quy-dinh";
import { nhomNoKhach } from "@/lib/quy-dinh-tinh";
import type { CanhBao } from "@/lib/canh-bao";

/** Cảnh báo các quy định đặc tả CRM 02/12/2026. Đây là lớp "chỉ cảnh báo": hiện cả khi công tắc chặn đang tắt, để chị Lâm thấy trước khi bật chặn. */
export async function themCanhBaoQuyDinh(nd: CoQuyen & { chiNhanhId: string | null }, ra: CanhBao[], homNay: string) {
  const db = sb(), cn = nd.chiNhanhId;
  const xemTien = coQuyen(nd, "baocao.tien_tong");  // nợ / vi phạm quy định của cả cơ sở = số tổng
  const xemLich = coQuyen(nd, "lich.xem");
  if (!xemTien && !xemLich) return;
  const qd = await docQuyDinh();
  const [vp, noRows, lichHomNay, bluu, lichMuon] = await Promise.all([
    xemTien ? Promise.resolve(db.rpc("dem_vi_pham_quy_dinh", { p_cn: cn ?? undefined, p_tu: congNgay(homNay, -14), p_pct: qd.traTruocPct })).then((r) => (r.data ?? {}) as { don_thieu_tra_truoc?: number; don_duoi_gia_toi_thieu?: number }) : null,
    // Chỉ lấy hoá đơn nợ đã quá hạn từ mốc nhóm 3 trở lên (hạn + mốc): ít dòng, đủ để đếm khách nhóm 3–4.
    xemTien ? (() => { let q = db.from("hoa_don").select("khach_id, ngay_hd, con_no").eq("trang_thai", "hoan_thanh").gt("con_no", 0).lte("ngay_hd", congNgay(homNay, -(qd.hanNoNgay + 1))).not("khach_id", "is", null).limit(1000); if (cn) q = q.eq("chi_nhanh_id", cn); return q; })() : null,
    xemLich ? (() => { let q = db.from("lich_hen").select("khach_id").gte("bat_dau", new Date(`${homNay}T00:00:00+07:00`).toISOString()).lt("bat_dau", new Date(`${congNgay(homNay, 1)}T00:00:00+07:00`).toISOString()).is("huy_luc", null).eq("la_lich_su", false).limit(500); if (cn) q = q.eq("chi_nhanh_id", cn); return q; })() : null,
    // Bảo lưu liệu trình còn mở, hạn trong 14 ngày tới hoặc đã quá hạn (không tự huỷ thẻ: quản lý quyết định).
    xemLich || xemTien ? (() => { let q = db.from("the_bao_luu").select("the_id, khach_id, het_han").is("ket_thuc_luc", null).lte("het_han", congNgay(homNay, Math.max(...qd.baoLuuNhacNgay, 14))).limit(300); if (cn) q = q.eq("chi_nhanh_id", cn); return q; })() : null,
    // Giữ lịch: khách chưa check-in quá N phút so với giờ hẹn hôm nay (chỉ cảnh báo, KHÔNG tự huỷ lịch).
    xemLich ? (() => { let q = db.from("lich_hen").select("id", { count: "exact", head: true }).in("trang_thai", ["chua_xac_nhan", "da_xac_nhan"]).is("checkin_luc", null).is("huy_luc", null).eq("la_lich_su", false)
      .gte("bat_dau", new Date(`${homNay}T00:00:00+07:00`).toISOString()).lt("bat_dau", new Date(Date.now() - qd.giuLichPhut * 60000).toISOString()); if (cn) q = q.eq("chi_nhanh_id", cn); return q; })() : null,
  ]);
  if ((lichMuon?.count ?? 0) > 0) ra.push({ ma: "qdmuon", nhan: `${lichMuon!.count} lịch hôm nay khách chưa đến quá ${qd.giuLichPhut} phút (cân nhắc nhả lịch cho khách khác, không tự huỷ)`, href: `/lich-hen?tu=${homNay}&den=${homNay}` });
  if (bluu?.data?.length) {
    const quaHan = bluu.data.filter((b) => (b.het_han as string) < homNay).length, sapHet = bluu.data.length - quaHan;
    if (sapHet > 0) ra.push({ ma: "bluu", nhan: `${sapHet} thẻ bảo lưu sắp hết hạn (trong ${Math.max(...qd.baoLuuNhacNgay)} ngày): gọi khách quay lại`, href: "/the" });
    if (quaHan > 0) ra.push({ ma: "bluu", nhan: `${quaHan} thẻ bảo lưu đã QUÁ hạn ${qd.baoLuuNgay} ngày: quản lý quyết định huỷ thẻ (không hoàn tiền) hoặc cho khách quay lại`, href: "/the" });
  }
  if (noRows?.data?.length) {
    const theoKhach = new Map<string, { ngayHd: string; conNo: number }[]>();
    for (const r of noRows.data) theoKhach.set(r.khach_id as string, [...(theoKhach.get(r.khach_id as string) ?? []), { ngayHd: r.ngay_hd as string, conNo: Number(r.con_no) }]);
    let soKhach = 0, tien = 0;
    for (const ds of theoKhach.values()) { const n = nhomNoKhach(ds, qd.hanNoNgay, homNay, qd.mocNo); if (n && n.nhom >= 3) { soKhach++; tien += n.tongNo; } }
    if (soKhach > 0) ra.push({ ma: "qdno", nhan: `${soKhach} khách nợ nhóm 3–4 (quá hạn từ ${qd.mocNo.nhom3} ngày), tổng ${tien.toLocaleString("vi-VN")} đ${qd.khoaLichNhom3 ? " — đang khoá đặt lịch mới" : ""}`, href: "/tai-chinh/cong-no-khach" });
  }
  if ((vp?.don_thieu_tra_truoc ?? 0) > 0) ra.push({ ma: "qdtra", nhan: `${vp!.don_thieu_tra_truoc} đơn nợ 14 ngày qua trả trước dưới ${qd.traTruocPct}% (quy định PL11)`, href: "/tai-chinh/cong-no-khach" });
  if ((vp?.don_duoi_gia_toi_thieu ?? 0) > 0) ra.push({ ma: "qdgia", nhan: `${vp!.don_duoi_gia_toi_thieu} đơn 14 ngày qua có dòng bán dưới giá tối thiểu`, href: "/hoa-hong/chinh-sach/cai-dat" });
  const khachHomNay = [...new Set((lichHomNay?.data ?? []).map((l) => l.khach_id as string))];
  if (khachHomNay.length) {
    const { data: coSk } = await db.from("khach_suc_khoe").select("khach_id").in("khach_id", khachHomNay);
    const co = new Set((coSk ?? []).map((x) => x.khach_id as string));
    const thieu = khachHomNay.filter((id) => !co.has(id)).length;
    if (thieu > 0) ra.push({ ma: "qdsk", nhan: `${thieu} khách có lịch hôm nay chưa khai hồ sơ sức khoẻ (dị ứng, thuốc, thai kỳ)`, href: `/lich-hen?tu=${homNay}&den=${homNay}` });
  }
}
