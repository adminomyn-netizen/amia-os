import { mucBaoDong, mucXauNhat, type Muc } from "@/lib/kpi-chi-tieu-tinh";
import type { Quyen, VaiTro } from "@/lib/quyen";

/**
 * Giao chỉ tiêu từ trên xuống (chị Lâm 29/11/2026): Công ty → Chi nhánh → Phòng ban → Nhân viên. Phần THUẦN (ma trận quyền theo cấp + dựng cây + đếm nút chưa giao), có test.
 * Cấp trên giao/chỉnh chỉ tiêu cấp NGAY DƯỚI và xem được toàn bộ cấp dưới. Không bịa số: nút chưa giao = null.
 */
export type Cap = "cong_ty" | "chi_nhanh" | "phong" | "nhan_vien";
export const NHAN_CAP: Record<Cap, string> = { cong_ty: "Công ty", chi_nhanh: "Chi nhánh", phong: "Phòng ban", nhan_vien: "Nhân viên" };
/** Ngưỡng làm tròn khi so tổng con với cha (đồng). */
const SAI_SO = 0.5;

/* ───────── Ma trận quyền theo cấp ───────── */
export type NguoiGiao = {
  nhanVienId: string; vaiTro: VaiTro; quyen: readonly Quyen[];
  /** Chi nhánh đang làm việc (null = mọi chi nhánh). */
  chiNhanhId: string | null;
  /** nhom_hh = "gd_chi_nhanh": Giám đốc chi nhánh. */
  nhomHh: string | null;
  /** Các phòng người này được chỉ định làm trưởng phòng (phong_ban.truong_phong_id). */
  truongPhongIds: readonly string[];
};
export type ViTri = { cnId?: string | null; pbId?: string | null };
const laAdmin = (v: NguoiGiao) => v.quyen.includes("hethong.phanquyen");   // Chủ và Kỹ thuật (quyền quản trị hệ thống)
const laGd = (v: NguoiGiao) => v.nhomHh === "gd_chi_nhanh";
/** Trưởng phòng chỉ có hiệu lực ở chi nhánh đang làm việc của mình (phòng ban dùng chung, nhưng chỉ tiêu phòng đặt theo từng chi nhánh). */
const laTp = (v: NguoiGiao, pb?: string | null, cn?: string | null) => !!pb && v.truongPhongIds.includes(pb) && trongPhamVi(v, cn);
const trongPhamVi = (v: NguoiGiao, cn?: string | null) => v.chiNhanhId == null || (!!cn && v.chiNhanhId === cn);
const xemQuanLy = (v: NguoiGiao) => v.quyen.includes("baocao.xem") || laGd(v);

/** Có XEM được nút ở cấp này không. Công ty: Chủ/Kỹ thuật/Kế toán. Chi nhánh: những người đó + quản lý (báo cáo) của chính chi nhánh. Phòng/Nhân viên: như chi nhánh, thêm trưởng phòng của phòng đó. Nhà đầu tư không có. */
export function duocXemNut(v: NguoiGiao, cap: Cap, vt: ViTri = {}): boolean {
  if (v.vaiTro === "nha_dau_tu") return false;
  const toanCtY = laAdmin(v) || v.vaiTro === "ke_toan";
  if (cap === "cong_ty") return toanCtY;
  if (toanCtY) return true;
  if (cap === "chi_nhanh") return xemQuanLy(v) && trongPhamVi(v, vt.cnId);
  return (xemQuanLy(v) && trongPhamVi(v, vt.cnId)) || laTp(v, vt.pbId, vt.cnId);
}
/** Có SỬA (giao) được nút ở cấp này không: cấp trên giao cấp ngay dưới. Công ty, Chi nhánh: Chủ/Kỹ thuật. Phòng: + Giám đốc chi nhánh của chi nhánh đó. Nhân viên: + trưởng phòng của phòng người đó. Kế toán và người chỉ xem KHÔNG sửa. */
export function duocSuaNut(v: NguoiGiao, cap: Cap, vt: ViTri = {}): boolean {
  if (v.vaiTro === "nha_dau_tu" || v.vaiTro === "chi_xem" || v.vaiTro === "ke_toan") return false;
  if (cap === "cong_ty" || cap === "chi_nhanh") return laAdmin(v);
  if (laAdmin(v)) return true;
  if (cap === "phong") return laGd(v) && trongPhamVi(v, vt.cnId);
  return (laGd(v) && trongPhamVi(v, vt.cnId)) || laTp(v, vt.pbId, vt.cnId);
}
/** Nút này thuộc trách nhiệm GIAO của người này (để đếm "còn N nút chưa giao"): Chủ/Kỹ thuật lo Công ty + Chi nhánh; Giám đốc chi nhánh lo Phòng + Nhân viên của chi nhánh mình; trưởng phòng lo Nhân viên phòng mình. */
export function chiuTrachNhiemGiao(v: NguoiGiao, cap: Cap, vt: ViTri = {}): boolean {
  if (!duocSuaNut(v, cap, vt)) return false;
  if (cap === "cong_ty" || cap === "chi_nhanh") return laAdmin(v);
  if (cap === "phong") return laGd(v) && trongPhamVi(v, vt.cnId);
  return (laGd(v) && trongPhamVi(v, vt.cnId)) || laTp(v, vt.pbId, vt.cnId);
}
/** Có vào được trang Giao chỉ tiêu không (xem ít nhất một cấp). */
export const duocVaoTrangGiao = (v: NguoiGiao) => v.vaiTro !== "nha_dau_tu" && (laAdmin(v) || v.vaiTro === "ke_toan" || xemQuanLy(v) || v.truongPhongIds.length > 0);

/* ───────── Dữ liệu thô của một tháng ───────── */
export type RawGiao = {
  nam: number; thang: number; hom: string; frac: number;
  chiNhanh: { id: string; ten: string; hoatDong: boolean }[];
  phong: { id: string; ten: string; truongId: string | null }[];
  nv: { id: string; ten: string; pbId: string | null; cnId: string | null; nhomHh: string | null; vai: string }[];
  mtCongTy: number | null;
  /** `${cn}|${phong}` → chỉ tiêu. */
  mtPhong: Record<string, number>;
  mtCn: Record<string, number>;
  /** `${cn}|${nv}` → chỉ tiêu (muc_tieu_doanh_so có nhan_vien_id). */
  mtNv: Record<string, number>;
  thucCn: Record<string, number>;
  thucNv: Record<string, number>;
  /** `${cn}|${nv}` đã từng có chỉ tiêu tháng trước hoặc có doanh số tháng trước/tháng này: tính vào "chưa giao" nếu tháng này chưa giao. */
  tienLe: string[];
  /** Ghi chú "chờ xác nhận" của từng nút: khoá `${cap}|${...}`. */
  cho: string[];
};

export type TrangThaiNut = "du" | "thieu" | "vuot" | "chua" | "da-giao";
export type Nut = {
  khoa: string; cap: Cap; ten: string; cnId: string | null; pbId: string | null; nvId: string | null;
  chiTieu: number | null; hieuLuc: number | null; tongCon: number; chenhCon: number | null;
  thuc: number; pct: number | null; mau: Muc; trangThai: TrangThaiNut;
  sua: boolean; canGiao: boolean; chiuTrachNhiem: boolean; choXacNhan: boolean;
  /** Số nút con (cấp ngay dưới) cần giao mà chưa giao. */
  chuaGiaoCon: number;
  con: Nut[];
};

const tong = (ds: Iterable<number>) => { let s = 0; for (const x of ds) s += x; return s; };
export const khoaNut = (cap: Cap, id: { cn?: string | null; pb?: string | null; nv?: string | null } = {}) => `${cap}:${id.cn ?? ""}:${id.pb ?? ""}:${id.nv ?? ""}`;

/** Tiến độ thời gian của tháng (0..1): đã qua = 1, đang chạy = (ngày-1+phần ngày)/số ngày, chưa tới = 0. */
export function tienDoThang(nam: number, thang: number, hom: string, frac: number): number {
  const namH = Number(hom.slice(0, 4)), thangH = Number(hom.slice(5, 7)), ngayH = Number(hom.slice(8, 10));
  const k = nam * 12 + thang, h = namH * 12 + thangH;
  if (k < h) return 1; if (k > h) return 0;
  return Math.min(1, Math.max(0, (ngayH - 1 + frac) / new Date(Date.UTC(nam, thang, 0)).getUTCDate()));
}

/**
 * Dựng cây Công ty → Chi nhánh → Phòng → Người cho MỘT người xem: nút không xem được bị bỏ (con xem được của nút bị bỏ được nâng lên, ví dụ trưởng phòng chỉ thấy phòng mình).
 * Chỉ tiêu hiệu lực của nút = chỉ tiêu đã giao, nếu chưa giao thì tổng con (nếu > 0). Trạng thái: Đã giao đủ (tổng con = cha), Còn thiếu, Vượt (tổng con > cha), Chưa giao.
 */
export function dungCay(r: RawGiao, v: NguoiGiao): { goc: Nut[]; chuaGiaoCuaToi: number } {
  const dsPhong = new Map(r.phong.map((p) => [p.id, p]));
  const tien = tienDoThang(r.nam, r.thang, r.hom, r.frac);
  const tienLe = new Set(r.tienLe);
  const cho = new Set(r.cho);
  let chuaGiaoCuaToi = 0;

  const taoNut = (o: { cap: Cap; ten: string; cn?: string | null; pb?: string | null; nv?: string | null; chiTieu: number | null; thuc: number; con: Nut[]; canGiao: boolean; coThuoc?: boolean }): Nut => {
    const tongCon = tong(o.con.map((c) => c.hieuLuc ?? 0));
    const hieuLuc = o.chiTieu != null ? o.chiTieu : tongCon > 0 ? tongCon : null;
    const coCon = o.con.length > 0;
    const chenhCon = o.chiTieu != null && coCon ? o.chiTieu - tongCon : null;
    const trangThai: TrangThaiNut = o.chiTieu == null ? "chua" : !coCon ? "da-giao" : Math.abs(chenhCon!) <= SAI_SO ? "du" : chenhCon! > 0 ? "thieu" : "vuot";
    const vt = { cnId: o.cn ?? null, pbId: o.pb ?? null };
    const sua = o.coThuoc === false ? false : duocSuaNut(v, o.cap, vt);
    const chiu = o.coThuoc === false ? false : chiuTrachNhiemGiao(v, o.cap, vt);
    if (chiu && o.canGiao && o.chiTieu == null) chuaGiaoCuaToi++;
    const khoa = khoaNut(o.cap, { cn: o.cn, pb: o.pb, nv: o.nv });
    return {
      khoa, cap: o.cap, ten: o.ten, cnId: o.cn ?? null, pbId: o.pb ?? null, nvId: o.nv ?? null,
      chiTieu: o.chiTieu, hieuLuc, tongCon, chenhCon, thuc: o.thuc,
      pct: hieuLuc != null && hieuLuc > 0 ? o.thuc / hieuLuc : null,
      mau: hieuLuc != null && hieuLuc > 0 ? mucBaoDong(o.thuc, hieuLuc * tien, hieuLuc) : "chua",
      trangThai, sua, canGiao: o.canGiao, chiuTrachNhiem: chiu, choXacNhan: cho.has(khoa),
      chuaGiaoCon: o.con.filter((c) => c.canGiao && c.chiTieu == null).length, con: o.con,
    };
  };

  const nutChiNhanh = r.chiNhanh.map((c) => {
    const nguoiCn = r.nv.filter((n) => n.cnId === c.id || `${c.id}|${n.id}` in r.mtNv || `${c.id}|${n.id}` in r.thucNv);
    const theoPhong = new Map<string | null, typeof nguoiCn>();
    for (const n of nguoiCn) { const k = n.pbId && dsPhong.has(n.pbId) ? n.pbId : null; theoPhong.set(k, [...(theoPhong.get(k) ?? []), n]); }
    for (const k of Object.keys(r.mtPhong)) { const [cn, pb] = k.split("|"); if (cn === c.id && !theoPhong.has(pb)) theoPhong.set(pb, []); }
    const phong = [...theoPhong.entries()].map(([pb, ds]) => {
      const nguoi = ds.map((n) => {
        const k = `${c.id}|${n.id}`;
        return taoNut({ cap: "nhan_vien", ten: n.ten, cn: c.id, pb, nv: n.id, chiTieu: r.mtNv[k] ?? null, thuc: r.thucNv[k] ?? 0, con: [], canGiao: tienLe.has(k) });
      }).sort((a, b) => (b.hieuLuc ?? -1) - (a.hieuLuc ?? -1) || a.ten.localeCompare(b.ten, "vi"));
      const k = pb ? `${c.id}|${pb}` : "";
      return taoNut({ cap: "phong", ten: pb ? dsPhong.get(pb)!.ten : "Chưa xếp phòng", cn: c.id, pb, chiTieu: pb ? r.mtPhong[k] ?? null : null, thuc: tong(nguoi.map((x) => x.thuc)), con: nguoi, canGiao: !!pb && nguoi.length > 0, coThuoc: !!pb });
    }).sort((a, b) => (a.pbId == null ? 1 : 0) - (b.pbId == null ? 1 : 0) || a.ten.localeCompare(b.ten, "vi"));
    return taoNut({ cap: "chi_nhanh", ten: c.ten, cn: c.id, chiTieu: r.mtCn[c.id] ?? null, thuc: r.thucCn[c.id] ?? 0, con: phong, canGiao: c.hoatDong });
  });
  const congTy = taoNut({ cap: "cong_ty", ten: "Toàn công ty", chiTieu: r.mtCongTy, thuc: tong(nutChiNhanh.map((c) => c.thuc)), con: nutChiNhanh, canGiao: true });

  // Cắt theo quyền xem: nút không xem được bị bỏ, con xem được của nó được nâng lên.
  const loc = (n: Nut): Nut[] => {
    const con = n.con.flatMap(loc);
    return duocXemNut(v, n.cap, { cnId: n.cnId, pbId: n.pbId }) ? [{ ...n, con }] : con;
  };
  return { goc: loc(congTy), chuaGiaoCuaToi };
}

/** Duyệt phẳng mọi nút của cây (gốc trước). */
export function lamPhang(goc: Nut[]): Nut[] { return goc.flatMap((n) => [n, ...lamPhang(n.con)]); }
export const tomMau = (...ds: Muc[]) => mucXauNhat(...ds);

/** Nhãn trạng thái giao cho nút. */
export function nhanTrangThai(n: Pick<Nut, "trangThai" | "chenhCon">): string {
  const g = (x: number) => `${Math.round(Math.abs(x)).toLocaleString("vi-VN")}đ`;
  if (n.trangThai === "chua") return "Chưa giao";
  if (n.trangThai === "da-giao") return "Đã giao";
  if (n.trangThai === "du") return "Đã giao đủ";
  return n.trangThai === "thieu" ? `Còn thiếu ${g(n.chenhCon ?? 0)}` : `Vượt ${g(n.chenhCon ?? 0)}`;
}

/** % của PHÒNG của một người (chỉ phần trăm, để mọi nhân viên thấy phòng mình đang ở đâu, không lộ số tiền): chỉ tiêu phòng đã giao, chưa giao thì tổng chỉ tiêu người trong phòng. null = phòng chưa có chỉ tiêu nào. */
export function tomTatPhong(r: RawGiao, cn: string, pb: string): { ten: string; pct: number | null; mau: Muc } | null {
  const p = r.phong.find((x) => x.id === pb);
  if (!p) return null;
  const nguoi = r.nv.filter((n) => n.pbId === pb && (n.cnId === cn || `${cn}|${n.id}` in r.mtNv || `${cn}|${n.id}` in r.thucNv));
  const tongNguoi = tong(nguoi.map((n) => r.mtNv[`${cn}|${n.id}`] ?? 0));
  const hl = r.mtPhong[`${cn}|${pb}`] ?? (tongNguoi > 0 ? tongNguoi : null);
  if (hl == null || !(hl > 0)) return { ten: p.ten, pct: null, mau: "chua" };
  const thuc = tong(nguoi.map((n) => r.thucNv[`${cn}|${n.id}`] ?? 0));
  return { ten: p.ten, pct: thuc / hl, mau: mucBaoDong(thuc, hl * tienDoThang(r.nam, r.thang, r.hom, r.frac), hl) };
}
