import { unstable_cache } from "next/cache";
import { sb } from "@/lib/db";
import { tatCaChiNhanh } from "@/lib/chi-nhanh";
import { congNgay, homNayHCM } from "@/lib/dinh-dang";
import { dsDenHomQuaNho, layChiTieuNho } from "@/lib/kpi-chi-tieu";
import { dungCay, khoaNut, type NguoiGiao, type RawGiao } from "@/lib/kpi-giao-tinh";
import type { NguoiDung } from "@/lib/auth";

const n = (x: unknown) => Number(x ?? 0) || 0;
const CHO = /chờ/i;

/** Dữ liệu thô của cây giao chỉ tiêu cho MỘT tháng (mọi chi nhánh), nhớ đệm 60 giây, tag "kpi-muc-tieu" (mọi thao tác giao/lưu chỉ tiêu xoá tag này). Chứa số của cả công ty nên CHỈ dùng ở máy chủ và luôn đi qua dungCay() để cắt theo quyền người xem. */
const docRaw = unstable_cache(async (nam: number, thang: number, hom: string): Promise<RawGiao> => {
  const db = sb();
  const tn = thang === 1 ? nam - 1 : nam, tt = thang === 1 ? 12 : thang - 1;
  const homQua = congNgay(hom, -1);
  const [dsCn, pbKq, nvKq, ctKq, phKq, dsKq, truocKq] = await Promise.all([
    tatCaChiNhanh(),
    db.from("phong_ban").select("id, ten, truong_phong_id, hoat_dong, thu_tu").eq("hoat_dong", true).order("thu_tu"),
    db.from("nhan_vien").select("id, ho_ten, phong_ban_id, chi_nhanh_id, nhom_hh, vai_tro").eq("hoat_dong", true).neq("vai_tro", "nha_dau_tu").limit(2000),
    db.from("muc_tieu_cong_ty").select("muc_tieu, ghi_chu").eq("nam", nam).eq("thang", thang).maybeSingle(),
    db.from("muc_tieu_phong").select("chi_nhanh_id, phong_ban_id, muc_tieu, ghi_chu").eq("nam", nam).eq("thang", thang),
    db.from("muc_tieu_doanh_so").select("chi_nhanh_id, nhan_vien_id, muc_tieu, ghi_chu").eq("nam", nam).eq("thang", thang),
    db.from("muc_tieu_doanh_so").select("chi_nhanh_id, nhan_vien_id, muc_tieu").eq("nam", tn).eq("thang", tt).not("nhan_vien_id", "is", null),
  ]);
  for (const k of [pbKq, nvKq, ctKq, phKq, dsKq, truocKq]) if (k.error) throw new Error(k.error.message);
  const namH = Number(hom.slice(0, 4)), thangH = Number(hom.slice(5, 7));
  const laThangNay = nam === namH && thang === thangH;
  const denNam = nam < namH ? `${nam}-12-31` : nam === namH ? homQua : null;
  const hoatDong = dsCn.filter((c) => c.hoat_dong);

  const thucCn: Record<string, number> = {}, thucNv: Record<string, number> = {}, tienLe = new Set<string>();
  let frac = 0;
  await Promise.all(hoatDong.map(async (c) => {
    const [dsNam, dl, dsTruoc] = await Promise.all([
      denNam ? dsDenHomQuaNho(nam, c.id, denNam) : Promise.resolve({} as Record<number, Record<string, number>>),
      laThangNay ? layChiTieuNho(c.id, hom) : Promise.resolve(null),
      thang === 1 ? dsDenHomQuaNho(tn, c.id, `${tn}-12-31`) : Promise.resolve(null),
    ]);
    if (dl) {
      frac = dl.kq.frac;
      thucCn[c.id] = dl.kq.cn.thang.thuc;
      for (const x of dl.kq.nguoi) { if (x.thang.thuc !== 0) thucNv[`${c.id}|${x.id}`] = x.thang.thuc; }
    } else {
      const m = dsNam[thang] ?? {};
      thucCn[c.id] = m.cn ?? 0;
      for (const [id, v] of Object.entries(m)) if (id !== "cn" && v !== 0) thucNv[`${c.id}|${id}`] = v;
    }
    const truoc = (thang === 1 ? dsTruoc?.[12] : dsNam[tt]) ?? {};
    for (const [id, v] of Object.entries(truoc)) if (id !== "cn" && v !== 0) tienLe.add(`${c.id}|${id}`);
    for (const k of Object.keys(thucNv)) if (k.startsWith(`${c.id}|`)) tienLe.add(k);
  }));
  for (const x of truocKq.data ?? []) if (x.nhan_vien_id) tienLe.add(`${x.chi_nhanh_id}|${x.nhan_vien_id}`);

  const mtCn: Record<string, number> = {}, mtNv: Record<string, number> = {}, mtPhong: Record<string, number> = {}, cho: string[] = [];
  for (const x of dsKq.data ?? []) {
    if (x.nhan_vien_id) { mtNv[`${x.chi_nhanh_id}|${x.nhan_vien_id}`] = n(x.muc_tieu); if (CHO.test(x.ghi_chu ?? "")) cho.push(khoaNut("nhan_vien", { cn: x.chi_nhanh_id, pb: pbCuaNv(nvKq.data, x.nhan_vien_id), nv: x.nhan_vien_id })); }
    else { mtCn[x.chi_nhanh_id] = n(x.muc_tieu); if (CHO.test(x.ghi_chu ?? "")) cho.push(khoaNut("chi_nhanh", { cn: x.chi_nhanh_id })); }
  }
  for (const x of phKq.data ?? []) { mtPhong[`${x.chi_nhanh_id}|${x.phong_ban_id}`] = n(x.muc_tieu); if (CHO.test(x.ghi_chu ?? "")) cho.push(khoaNut("phong", { cn: x.chi_nhanh_id, pb: x.phong_ban_id })); }
  if (CHO.test(ctKq.data?.ghi_chu ?? "")) cho.push(khoaNut("cong_ty"));
  const bo = (s: string) => s.replace(/^MSC[.\-A-Z0-9]*\.\s*/, "");
  return {
    nam, thang, hom, frac,
    chiNhanh: dsCn.filter((c) => c.hoat_dong || c.id in mtCn).map((c) => ({ id: c.id, ten: c.ten, hoatDong: c.hoat_dong })),
    phong: (pbKq.data ?? []).map((p) => ({ id: p.id, ten: p.ten, truongId: p.truong_phong_id })),
    nv: (nvKq.data ?? []).map((x) => ({ id: x.id, ten: bo(x.ho_ten), pbId: x.phong_ban_id, cnId: x.chi_nhanh_id, nhomHh: x.nhom_hh, vai: x.vai_tro })),
    mtCongTy: ctKq.data ? n(ctKq.data.muc_tieu) : null, mtPhong, mtCn, mtNv, thucCn, thucNv, tienLe: [...tienLe], cho,
  };
}, ["kpi-giao-v1"], { revalidate: 60, tags: ["kpi-muc-tieu"] });
const pbCuaNv = (ds: { id: string; phong_ban_id: string | null }[] | null, id: string) => ds?.find((x) => x.id === id)?.phong_ban_id ?? null;

export const layRawGiao = (nam: number, thang: number) => docRaw(nam, thang, homNayHCM());

/** Ngữ cảnh quyền theo cấp của người đăng nhập: trưởng phòng lấy từ phong_ban.truong_phong_id, giám đốc chi nhánh từ nhan_vien.nhom_hh (không gán ai). */
export function nguoiGiaoTu(nd: NguoiDung, raw: RawGiao): NguoiGiao {
  const toi = raw.nv.find((x) => x.id === nd.nhanVienId);
  return { nhanVienId: nd.nhanVienId, vaiTro: nd.vaiTro, quyen: nd.quyen, chiNhanhId: nd.chiNhanhId, nhomHh: toi?.nhomHh ?? null, truongPhongIds: raw.phong.filter((p) => p.truongId === nd.nhanVienId).map((p) => p.id) };
}

/** Ngữ cảnh quyền theo cấp đọc TƯƠI từ CSDL (không dùng bản nhớ đệm): giám đốc chi nhánh = nhan_vien.nhom_hh, trưởng phòng = phong_ban.truong_phong_id. Dùng ở mọi chỗ kiểm quyền phía máy chủ (trang, route Excel, server action). Không để trong tệp "use server" (mọi export ở đó thành action gọi được từ ngoài). */
export async function nguoiGiaoMoi(nd: NguoiDung): Promise<NguoiGiao> {
  const db = sb();
  const [{ data: me }, { data: pbs }] = await Promise.all([
    db.from("nhan_vien").select("nhom_hh").eq("id", nd.nhanVienId).maybeSingle(),
    db.from("phong_ban").select("id").eq("truong_phong_id", nd.nhanVienId).eq("hoat_dong", true),
  ]);
  return { nhanVienId: nd.nhanVienId, vaiTro: nd.vaiTro, quyen: nd.quyen, chiNhanhId: nd.chiNhanhId, nhomHh: me?.nhom_hh ?? null, truongPhongIds: (pbs ?? []).map((p) => p.id) };
}

/** Cây giao chỉ tiêu của tháng cho người xem (đã cắt theo quyền) + số nút chưa giao thuộc trách nhiệm của họ. */
export async function layCayGiao(nd: NguoiDung, nam: number, thang: number) {
  const raw = await layRawGiao(nam, thang);
  const v = nguoiGiaoTu(nd, raw);
  return { raw, v, ...dungCay(raw, v) };
}

/** Ghi lịch sử đổi chỉ tiêu (ai, lúc nào, cũ → mới). Lỗi ghi lịch sử không làm hỏng việc lưu chỉ tiêu. */
export type DongLichSu = { cap: "cong_ty" | "chi_nhanh" | "phong" | "nhan_vien"; chi_nhanh_id?: string | null; phong_ban_id?: string | null; nhan_vien_id?: string | null; nam: number; thang: number; cu: number | null; moi: number | null; ghi_chu?: string | null };
export async function ghiLichSu(nguoiId: string, ds: DongLichSu[]) {
  const dong = ds.filter((d) => d.cu !== d.moi);
  if (!dong.length) return;
  await sb().from("muc_tieu_lich_su").insert(dong.map((d) => ({ nguoi_id: nguoiId, cap: d.cap, chi_nhanh_id: d.chi_nhanh_id ?? null, phong_ban_id: d.phong_ban_id ?? null, nhan_vien_id: d.nhan_vien_id ?? null, nam: d.nam, thang: d.thang, cu: d.cu, moi: d.moi, ghi_chu: d.ghi_chu ?? null }))).then(() => undefined, () => undefined);
}
