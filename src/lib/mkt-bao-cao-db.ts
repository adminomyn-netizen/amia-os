import "server-only";
import { sb } from "@/lib/db";
import type { NguoiDung } from "@/lib/auth";
import { tenChienDich } from "@/lib/ten-chien-dich";
import { laQuanTriPhong, thangVN, xemCaPhong, type NguoiThaoTac } from "@/lib/mkt-quan-tri";
import { coCotChienDichMoi, layChan, layKpiThang, laySo, layViec, tenNguoi, thieuBang, xemTienMkt } from "@/lib/mkt-quan-tri-db";
import { laySoCoSan } from "@/lib/mkt-quan-tri-co-san";
import { tuanSau, type DuLieuBc, type ViecBc } from "@/lib/mkt-bao-cao";

export type LocBc = { tu: string; den: string; nguoi?: string; cd?: string; kenh?: string; loai?: string };

/** Đọc dữ liệu báo cáo vận hành theo ĐÚNG phạm vi người xem (dùng chung cho trang và xuất tệp):
 *  - không xem cả phòng ⇒ chỉ việc mình làm / giao / duyệt và KPI của chính mình;
 *  - outsource: người không quản trị chỉ thấy hợp đồng mình phụ trách; tiền chỉ khi xemTienMkt. */
export async function layDuLieuBaoCao(nd: NguoiDung, ng: NguoiThaoTac, loc: LocBc, bay: number): Promise<DuLieuBc> {
  const db = sb(), caPhong = xemCaPhong(ng), xemTien = xemTienMkt(nd, ng);
  const thang = thangVN(new Date(`${loc.den}T12:00:00+07:00`).toISOString());
  const [viecKq, coSan, { so }, { ds: kpi }, tuan] = await Promise.all([
    // Người gắn một cơ sở chỉ thấy (và chỉ xuất) số của cơ sở mình, như Báo cáo marketing có sẵn.
    layViec(ng, { nguoi: loc.nguoi, chienDich: loc.cd, loai: loc.loai, chiNhanh: nd.chiNhanhId ?? undefined }), laySoCoSan({ tu: loc.tu, den: loc.den, chienDich: loc.cd, chiNhanh: nd.chiNhanhId ?? undefined }),
    laySo({ tuThang: `${loc.tu.slice(0, 7)}-01`, denThang: thang }), layKpiThang(thang), Promise.resolve(tuanSau(loc.den)),
  ]);
  const cdKenh = new Map(coSan.chienDich.map((c) => [c.id, c.kenh]));
  const viec = (viecKq.ds as unknown as ViecBc[]).filter((v) => !loc.kenh || v.kenh === loc.kenh || (!v.kenh && v.chien_dich_id && cdKenh.get(v.chien_dich_id) === loc.kenh));
  const rieng = (id: string) => caPhong || id === nd.nhanVienId;
  const [chan, hmKq, khKq, osHd] = await Promise.all([
    layChan(viec.map((v) => v.id)),
    db.from("mkt_cd_hang_muc").select("id, chien_dich_id, trong_so").limit(5000),
    db.from("mkt_ke_hoach_dong").select("ma, tieu_de, loai, ngay, nguoi_lam_id, ke_hoach_id").gte("ngay", tuan.tu).lte("ngay", tuan.den).limit(2000),
    db.from("mkt_os_hop_dong").select("id, ma, ten, doi_tac_id, gia_tri, phu_trach_id, chien_dich_id").limit(1000),
  ]);
  const osCoBang = !thieuBang(osHd.error);
  const hopDong = (osHd.data ?? []).filter((h) => (laQuanTriPhong(ng) || ng.duyet || h.phu_trach_id === nd.nhanVienId) && (!loc.cd || h.chien_dich_id === loc.cd));
  const hdIds = hopDong.map((h) => h.id);
  const [{ data: dt }, { data: osHm }, { data: khDs }] = await Promise.all([
    hopDong.length ? db.from("mkt_os_doi_tac").select("id, ten").in("id", [...new Set(hopDong.map((h) => h.doi_tac_id))]) : Promise.resolve({ data: [] as { id: string; ten: string }[] }),
    hdIds.length ? db.from("mkt_os_hang_muc").select("id, hop_dong_id, loai, don_vi, so_luong_cam_ket").in("hop_dong_id", hdIds) : Promise.resolve({ data: [] as { id: string; hop_dong_id: string; loai: string; don_vi: string; so_luong_cam_ket: number }[] }),
    khKq.data?.length ? db.from("mkt_ke_hoach").select("id, ma").in("id", [...new Set(khKq.data.map((k) => k.ke_hoach_id))]) : Promise.resolve({ data: [] as { id: string; ma: string }[] }),
  ]);
  const hmIds = (osHm ?? []).map((h) => h.id);
  const [{ data: osBg }, { data: osTt }] = await Promise.all([
    hmIds.length ? db.from("mkt_os_ban_giao").select("hang_muc_id, so_luong, so_luong_nghiem_thu, ket_qua").in("hang_muc_id", hmIds) : Promise.resolve({ data: [] as { hang_muc_id: string; so_luong: number; so_luong_nghiem_thu: number | null; ket_qua: string }[] }),
    hdIds.length && xemTien ? db.from("mkt_os_thanh_toan").select("hop_dong_id, so_tien, trang_thai").in("hop_dong_id", hdIds) : Promise.resolve({ data: [] as { hop_dong_id: string; so_tien: number; trang_thai: string }[] }),
  ]);
  const tenDt = new Map((dt ?? []).map((d) => [d.id, d.ten])), maKh = new Map((khDs ?? []).map((k) => [k.id, k.ma]));
  const soLoc = so.filter((x) => rieng(x.nguoi_id) && (!loc.nguoi || x.nguoi_id === loc.nguoi) && viec.some((v) => v.id === x.viec_id));
  const kpiLoc = kpi.filter((k) => rieng(k.nguoi_id) && (!loc.nguoi || k.nguoi_id === loc.nguoi));
  const khTuanSau = (khKq.data ?? []).filter((k) => (caPhong || k.nguoi_lam_id === nd.nhanVienId) && (!loc.nguoi || k.nguoi_lam_id === loc.nguoi) && (!loc.loai || k.loai === loc.loai));
  // KPI chiến dịch (cột 0486) chỉ đọc khi DB đã có cột.
  const { data: kpiCd } = (await coCotChienDichMoi()) ? await db.from("chien_dich").select("id, kpi_mo_ta, kpi_muc_tieu, kpi_don_vi").limit(1000) : { data: [] as { id: string; kpi_mo_ta: string | null; kpi_muc_tieu: number | null; kpi_don_vi: string | null }[] };
  const kpiTheoCd = new Map((kpiCd ?? []).map((k) => [k.id, k]));
  const chienDich = coSan.chienDich.filter((c) => !loc.kenh || c.kenh === loc.kenh).map((c) => ({ ...c, ...(kpiTheoCd.get(c.id) ?? {}) }));
  const cdIds = new Set(chienDich.map((c) => c.id));
  const ten = await tenNguoi([...viec.map((v) => v.nguoi_lam_id), ...kpiLoc.map((k) => k.nguoi_id), ...soLoc.map((x) => x.nguoi_id), ...khTuanSau.map((k) => k.nguoi_lam_id)]);
  return {
    tu: loc.tu, den: loc.den, bay, coBang: viecKq.coBang, xemTien, viec, so: soLoc, chan, kpi: kpiLoc, thang, ten,
    tenCd: new Map(coSan.chienDich.map((c) => [c.id, tenChienDich(c.ten)])), chienDich,
    chiPhi: coSan.chiPhi.filter((r) => !loc.kenh || cdIds.has(r.chien_dich_id)), lead: coSan.lead.filter((l) => !loc.kenh || (l.chien_dich_id && cdIds.has(l.chien_dich_id))),
    hangMuc: thieuBang(hmKq.error) ? [] : (hmKq.data ?? []).map((h) => ({ ...h, trong_so: h.trong_so == null ? null : Number(h.trong_so) })),
    keHoachTuanSau: khTuanSau.map((k) => ({ ...k, ke_hoach: maKh.get(k.ke_hoach_id) ?? "" })),
    os: {
      coBang: osCoBang, hopDong: hopDong.map((h) => ({ id: h.id, ma: h.ma, ten: h.ten, doi_tac: tenDt.get(h.doi_tac_id) ?? "", gia_tri: xemTien && h.gia_tri != null ? Number(h.gia_tri) : null })),
      hangMuc: (osHm ?? []).map((h) => ({ ...h, so_luong_cam_ket: Number(h.so_luong_cam_ket) })),
      banGiao: (osBg ?? []).map((b) => ({ ...b, so_luong: Number(b.so_luong), so_luong_nghiem_thu: b.so_luong_nghiem_thu == null ? null : Number(b.so_luong_nghiem_thu) })),
      thanhToan: (osTt ?? []).map((t) => ({ ...t, so_tien: Number(t.so_tien) })),
    },
  };
}
