import "server-only";
import { sb } from "@/lib/db";
import { congNgay, homNayHCM } from "@/lib/dinh-dang";
import { docHet } from "@/lib/xuat-excel";
import { nguoiCua, type DongRpc } from "@/lib/kpi-muc-tieu";
import { tenGon } from "@/lib/chia-doanh-so";
import { chiaMucTieuNgay, daDat, demChuoi, type TheThanhTich } from "@/lib/khen-thuong-tinh";

/**
 * Doanh số ngày của từng người = đúng cách bảng KPI mục tiêu tính (tiền thu thật theo ngày thu, chia cho người chốt: bc_cs_hh_dong + nguoiChot).
 * Không chạm luồng thu tiền: máy đang mở ứng dụng hỏi /api/khen-thuong/hom-nay, máy chủ kiểm lại (nhớ 20 giây) và ghi người mới đạt.
 */

export type MucTieuThang = { dau: string; soNgay: number; theoCn: Map<string, { cn: string; nv: string; thang: number | null; sua: Map<number, number>; ngay: number[] }> };

/** Mục tiêu từng ngày của một tháng, theo (chi nhánh, người). */
export async function layMucTieuThang(nam: number, thang: number): Promise<MucTieuThang> {
  const db = sb();
  const dau = `${nam}-${String(thang).padStart(2, "0")}-01`;
  const soNgay = new Date(Date.UTC(nam, thang, 0)).getUTCDate();
  const [mt, sua] = await Promise.all([
    docHet((a, b) => db.from("muc_tieu_doanh_so").select("chi_nhanh_id, nhan_vien_id, muc_tieu").eq("nam", nam).eq("thang", thang).not("nhan_vien_id", "is", null).order("id").range(a, b)),
    docHet((a, b) => db.from("muc_tieu_ngay").select("chi_nhanh_id, nhan_vien_id, ngay, muc_tieu").gte("ngay", dau).lte("ngay", congNgay(dau, soNgay - 1)).order("ngay").order("nhan_vien_id").order("chi_nhanh_id").range(a, b)),
  ]);
  const theoCn: MucTieuThang["theoCn"] = new Map();
  const lay = (cn: string, nv: string) => {
    let x = theoCn.get(`${cn}|${nv}`);
    if (!x) { x = { cn, nv, thang: null, sua: new Map(), ngay: [] }; theoCn.set(`${cn}|${nv}`, x); }
    return x;
  };
  for (const r of mt) lay(r.chi_nhanh_id, r.nhan_vien_id!).thang = Number(r.muc_tieu);
  for (const r of sua) lay(r.chi_nhanh_id, r.nhan_vien_id).sua.set(Number(r.ngay.slice(8)) - 1, Number(r.muc_tieu));
  for (const x of theoCn.values()) x.ngay = chiaMucTieuNgay(x.thang ?? 0, soNgay, x.sua);
  return { dau, soNgay, theoCn };
}

/** Mục tiêu một ngày của từng người (cộng mọi chi nhánh), kèm chi nhánh có mục tiêu lớn nhất. */
function mucTieuTheoNguoi(m: MucTieuThang, ngay: string) {
  const i = Number(ngay.slice(8)) - 1;
  const ra = new Map<string, { mucTieu: number; cn: string; lonNhat: number }>();
  for (const x of m.theoCn.values()) {
    const v = x.ngay[i] ?? 0, cu = ra.get(x.nv);
    if (!cu) ra.set(x.nv, { mucTieu: v, cn: x.cn, lonNhat: v });
    else { cu.mucTieu += v; if (v > cu.lonNhat) { cu.cn = x.cn; cu.lonNhat = v; } }
  }
  return ra;
}

async function doanhSoNgay(ngay: string) {
  const db = sb();
  const dong = (await docHet((a, b) => db.rpc("bc_cs_hh_dong", { p_tu: ngay, p_den: ngay }).order("dong_id").range(a, b))) as unknown as DongRpc[];
  const ra = new Map<string, number>();
  for (const r of dong) for (const p of nguoiCua(r)) ra.set(p.nv, (ra.get(p.nv) ?? 0) + (Number(r.tt) * p.tl) / 100);
  return ra;
}

const namThang = (d: string) => d.slice(0, 7);

/** Kiểm một ngày: ghi người mới đạt, cập nhật doanh số mới nhất của người đã ghi. */
export async function kiemNgay(ngay: string) {
  const db = sb();
  const thangCua = new Map<string, Promise<MucTieuThang>>();
  const thangNay = (d: string) => {
    let p = thangCua.get(namThang(d));
    if (!p) { p = layMucTieuThang(Number(d.slice(0, 4)), Number(d.slice(5, 7))); thangCua.set(namThang(d), p); }
    return p;
  };
  const [mt, thuc, daCo] = await Promise.all([
    thangNay(ngay).then((m) => mucTieuTheoNguoi(m, ngay)),
    doanhSoNgay(ngay),
    db.from("thanh_tich_ngay").select("nhan_vien_id, thuc_cuoi, muc_tieu, chi_nhanh_id").eq("ngay", ngay),
  ]);
  if (daCo.error) throw new Error(daCo.error.message);
  const ghi = async (nv: string, cn: string, so: number, mucTieu: number, chuoi: number) => {
    const { error } = await db.rpc("kt_ghi_thanh_tich", { p_ngay: ngay, p_nv: nv, p_cn: cn, p_thuc: so, p_muc_tieu: mucTieu, p_chuoi: chuoi });
    if (error) throw new Error(error.message);
  };
  const coRoi = new Set<string>();
  for (const x of daCo.data ?? []) {
    coRoi.add(x.nhan_vien_id);
    const so = Math.round(thuc.get(x.nhan_vien_id) ?? 0);
    if (so !== Number(x.thuc_cuoi)) await ghi(x.nhan_vien_id, x.chi_nhanh_id as string, so, Number(x.muc_tieu), 1);
  }
  // Nhiều người cùng được phát hiện một lượt: xếp thứ theo % đạt.
  const moi = [...mt.entries()]
    .map(([nv, m]) => ({ nv, cn: m.cn, mucTieu: m.mucTieu, so: Math.round(thuc.get(nv) ?? 0) }))
    .filter((x) => !coRoi.has(x.nv) && daDat(x.so, x.mucTieu))
    .sort((a, b) => b.so / b.mucTieu - a.so / a.mucTieu);
  if (!moi.length) return;
  const { data: nvs, error } = await db.from("nhan_vien").select("id").in("id", moi.map((x) => x.nv)).eq("hoat_dong", true);
  if (error) throw new Error(error.message);
  const dangLam = new Set((nvs ?? []).map((x) => x.id));
  const tu = congNgay(ngay, -60);
  for (const x of moi) {
    if (!dangLam.has(x.nv)) continue;
    const { data: cu, error: loiCu } = await db.from("thanh_tich_ngay").select("ngay, thuc_cuoi, muc_tieu").eq("nhan_vien_id", x.nv).gte("ngay", tu).lt("ngay", ngay);
    if (loiCu) throw new Error(loiCu.message);
    const dat = new Set((cu ?? []).filter((r) => daDat(Number(r.thuc_cuoi), Number(r.muc_tieu))).map((r) => r.ngay));
    let chuoi = 1;
    if (dat.size) {
      // Chỉ cần mục tiêu của các tháng từ ngày đạt cũ nhất tới nay.
      const cuNhat = [...dat].sort()[0];
      const mucCua = new Map<string, number>();
      for (let d = cuNhat; d < ngay; d = congNgay(d, 1)) mucCua.set(d, mucTieuTheoNguoi(await thangNay(d), d).get(x.nv)?.mucTieu ?? 0);
      chuoi = demChuoi(ngay, dat, (d) => mucCua.get(d) ?? 0);
    }
    await ghi(x.nv, x.cn, x.so, x.mucTieu, chuoi);
  }
}

let dangKiem: Promise<void> | null = null, kiemLuc = 0, homQuaLuc = 0;
/** Gộp mọi máy đang hỏi: tối đa một lần kiểm mỗi 20 giây. Hôm qua kiểm lại 10 phút/lần để không sót tiền thu cuối ngày (chỉ vào Vinh danh, không bắn pháo). */
export function kiemHomNay(): Promise<void> {
  if (dangKiem) return dangKiem;
  if (Date.now() - kiemLuc < 20_000) return Promise.resolve();
  const hom = homNayHCM();
  dangKiem = (async () => {
    if (Date.now() - homQuaLuc > 600_000) { await kiemNgay(congNgay(hom, -1)); homQuaLuc = Date.now(); }
    await kiemNgay(hom);
    kiemLuc = Date.now();
  })().finally(() => { dangKiem = null; });
  return dangKiem;
}

export type ThanhTich = TheThanhTich & { ngay: string; thucCuoi: number };

/** Thành tích còn hiệu lực (doanh số mới nhất vẫn đạt) trong khoảng ngày, kèm người đã chúc mừng. */
export async function layThanhTich(tu: string, den: string, nguoiXem: string, id?: string): Promise<ThanhTich[]> {
  const db = sb();
  const ds = await docHet((a, b) => {
    const q = db.from("thanh_tich_ngay").select("id, ngay, nhan_vien_id, thuc, muc_tieu, thuc_cuoi, thu_tu, chuoi, dat_luc").gte("ngay", tu).lte("ngay", den);
    return (id ? q.eq("id", id) : q).order("ngay", { ascending: false }).order("thu_tu").range(a, b);
  });
  const con = ds.filter((x) => daDat(Number(x.thuc_cuoi), Number(x.muc_tieu)));
  if (!con.length) return [];
  const chia = <T,>(a: T[]) => Array.from({ length: Math.ceil(a.length / 80) }, (_, i) => a.slice(i * 80, i * 80 + 80));
  const chuc = (await Promise.all(chia(con.map((x) => x.id)).map((c) => docHet((a, b) => db.from("chuc_mung").select("thanh_tich_id, nhan_vien_id, luc").in("thanh_tich_id", c).order("luc").order("nhan_vien_id").range(a, b))))).flat();
  const ids = [...new Set([...con.map((x) => x.nhan_vien_id), ...chuc.map((x) => x.nhan_vien_id)])];
  const nvs = (await Promise.all(chia(ids).map(async (c) => (await db.from("nhan_vien").select("id, ho_ten, anh_dai_dien").in("id", c)).data ?? []))).flat();
  const nv = new Map(nvs.map((x) => [x.id, x]));
  return con.map((x) => {
    const c = chuc.filter((k) => k.thanh_tich_id === x.id);
    return {
      id: x.id, ngay: x.ngay, nhanVienId: x.nhan_vien_id, ten: tenGon(nv.get(x.nhan_vien_id)?.ho_ten ?? ""), anh: nv.get(x.nhan_vien_id)?.anh_dai_dien ?? null,
      thuc: Number(x.thuc), mucTieu: Number(x.muc_tieu), thucCuoi: Number(x.thuc_cuoi), thuTu: x.thu_tu, chuoi: x.chuoi, datLuc: x.dat_luc,
      chucMung: c.map((k) => tenGon(nv.get(k.nhan_vien_id)?.ho_ten ?? "")), daChuc: c.some((k) => k.nhan_vien_id === nguoiXem),
    };
  });
}

let dsDem: { ngay: string; luc: number; ds: { id: string; thuTu: number }[] } | null = null;
/** Danh sách NHẸ cho lượt hỏi định kỳ (không kèm ảnh đại diện, tiết kiệm egress), mọi máy dùng chung 20 giây. */
export async function layIdHomNay(ngay: string): Promise<{ id: string; thuTu: number }[]> {
  if (dsDem?.ngay === ngay && Date.now() - dsDem.luc < 20_000) return dsDem.ds;
  const { data, error } = await sb().from("thanh_tich_ngay").select("id, thu_tu, thuc_cuoi, muc_tieu").eq("ngay", ngay).order("thu_tu");
  if (error) throw new Error(error.message);
  const ds = (data ?? []).filter((x) => daDat(Number(x.thuc_cuoi), Number(x.muc_tieu))).map((x) => ({ id: x.id, thuTu: x.thu_tu }));
  dsDem = { ngay, luc: Date.now(), ds };
  return ds;
}
