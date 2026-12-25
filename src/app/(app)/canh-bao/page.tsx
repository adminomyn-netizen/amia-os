import Link from "next/link";
import { yeuCauQuyen } from "@/lib/auth";
import { dsChiNhanhRutGon } from "@/lib/chi-nhanh";
import { coQuyen, xemGiaVon } from "@/lib/quyen";
import { sb } from "@/lib/db";
import { ngayVN } from "@/lib/dinh-dang";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { Bang } from "@/components/ui/Table";
import { NutHop } from "@/components/ui/BieuMau";
import { laySoCanhBao } from "@/lib/canh-bao-kho";
import { duocXemNhatKy } from "@/lib/nhat-ky-sua";
import { duocBoQua, LOAI_CAN_GIA_VON, NHAN_LOAI, NHAN_MANG, NHAN_MUC, QUYEN_XU_LY } from "@/lib/canh-bao-kho-tinh";
import { dongCanhBao } from "./actions";

const GIOI_HAN = 300;
const MAU_MUC: Record<string, string> = { do: "bg-loi-nen text-loi", vang: "bg-giay-tram text-muc", xanh: "bg-nhan-nhat text-nhan-dam" };

/** Cảnh báo đang mở (kế toán đợt 1, mục 0.2): hệ thống quét kho 15 phút một lần, hết điều kiện thì tự đóng. Chỉ hiện trên phần mềm. */
export default async function TrangCanhBao({ searchParams }: { searchParams: Promise<{ cn?: string; muc?: string; mang?: string }> }) {
  const nd = await yeuCauQuyen("kho.xem");
  const sp = await searchParams;
  const { data: dsCn } = await dsChiNhanhRutGon();
  const cn = nd.chiNhanhId ?? (dsCn.some((c) => c.id === sp.cn) ? sp.cn! : "");
  const muc = sp.muc && sp.muc in NHAN_MUC ? sp.muc : "", mang = sp.mang && sp.mang in NHAN_MANG ? sp.mang : "";
  let q = sb().from("canh_bao").select("id, mang, loai, muc_do, chi_nhanh_id, noi_dung, phat_hien_luc").eq("trang_thai", "mo");
  if (cn) q = q.or(`chi_nhanh_id.eq.${cn},chi_nhanh_id.is.null`);
  if (mang) q = q.eq("mang", mang);
  if (!xemGiaVon(nd)) q = q.neq("loai", LOAI_CAN_GIA_VON);
  // Đối chiếu nội bộ (0436) có số tiền: chỉ Chủ và Kế toán trưởng.
  const { keToanTruong } = await laySoCanhBao();
  if (!duocXemNhatKy(nd.vaiTro, nd.nhanVienId, keToanTruong)) q = q.neq("mang", "noi_bo");
  // Đỏ trước, rồi vàng, xanh (thứ tự chữ cái: do < vang < xanh).
  const { data, error } = await q.order("muc_do").order("phat_hien_luc", { ascending: false }).limit(1000);
  const tatCa = data ?? [];
  const loc = muc ? tatCa.filter((c) => c.muc_do === muc) : tatCa;
  const ds = loc.slice(0, GIOI_HAN);
  const xuLy = QUYEN_XU_LY.some((x) => coQuyen(nd, x));
  const boQua = duocBoQua(nd.vaiTro, nd.nhanVienId, keToanTruong);
  const url = (doi: { cn?: string; muc?: string; mang?: string }) => {
    const u = new URLSearchParams(Object.entries({ cn, muc, mang, ...doi }).filter((x): x is [string, string] => !!x[1]));
    return `/canh-bao${u.size ? `?${u}` : ""}`;
  };
  const hang = (nhan: string, muc_: { khoa: string; ten: string; href: string; chon: boolean }[]) => (
    <nav aria-label={nhan} className="flex flex-wrap gap-2 text-[14px]">
      {muc_.map((m) => <Link key={m.khoa} href={m.href} aria-current={m.chon ? "page" : undefined} className={`rounded-nho px-3 py-2 ${m.chon ? "bg-nhan-nhat font-medium text-nhan-dam" : "text-muc-3 hover:text-muc"}`}>{m.ten}</Link>)}
    </nav>
  );
  const mangCo = [...new Set(["kho", ...tatCa.map((c) => c.mang)])];
  return (
    <>
      <TieuDeNoi quayLai={{ href: "/kho", nhan: "Kho" }} tieuDe="Cảnh báo" phu="Kho được quét 15 phút một lần. Hết điều kiện thì cảnh báo tự đóng. Đã xử lý mà vẫn còn thì 24 giờ sau báo lại." />
      <div className="mb-4 space-y-2">
        {!nd.chiNhanhId && dsCn.length > 1 && hang("Chi nhánh", [{ khoa: "", ten: "Tất cả chi nhánh", href: url({ cn: "" }), chon: !cn }, ...dsCn.map((c) => ({ khoa: c.id, ten: c.ten, href: url({ cn: c.id }), chon: c.id === cn }))])}
        {hang("Mức", [{ khoa: "", ten: `Tất cả (${tatCa.length})`, href: url({ muc: "" }), chon: !muc }, ...Object.entries(NHAN_MUC).map(([k, v]) => ({ khoa: k, ten: `${v} (${tatCa.filter((c) => c.muc_do === k).length})`, href: url({ muc: k }), chon: muc === k }))])}
        {mangCo.length > 1 && hang("Mảng", [{ khoa: "", ten: "Mọi mảng", href: url({ mang: "" }), chon: !mang }, ...mangCo.map((k) => ({ khoa: k, ten: NHAN_MANG[k] ?? k, href: url({ mang: k }), chon: mang === k }))])}
      </div>
      {error ? <p role="alert" className="rounded-nho bg-loi-nen px-3 py-2.5 text-[14px] text-loi">Chưa đọc được cảnh báo. Tải lại trang.</p> : (
        <Bang noi duLieu={ds} khoa={(r) => String(r.id)} trong="Không có cảnh báo nào đang mở." cot={[
          { nhan: "Mức", hienThi: (r) => <span className={`rounded-nho px-2 py-1 text-[12.5px] font-medium ${MAU_MUC[r.muc_do]}`}>{NHAN_MUC[r.muc_do]}</span> },
          { nhan: "Nội dung", chinh: true, hienThi: (r) => <span className="text-muc"><span className="font-medium">{NHAN_LOAI[r.loai] ?? r.loai}.</span> {r.noi_dung}</span> },
          { nhan: "Phát hiện", hienThi: (r) => ngayVN(r.phat_hien_luc) },
          ...(xuLy || boQua ? [{ nhan: "", phai: true, hienThi: (r: (typeof ds)[number]) => (
            <span className="inline-flex flex-wrap justify-end gap-2">
              {xuLy && <NutHop nhan="Đã xử lý" tieuDe="Đã xử lý cảnh báo" moTa={r.noi_dung} kieu="phu" action={dongCanhBao} an={{ id: String(r.id), trang_thai: "da_xu_ly" }} truong={[{ ten: "ly_do", nhan: "Đã làm gì (ít nhất 10 ký tự)", loai: "nhieu_dong", batBuoc: true, rong: true }]} />}
              {boQua && <NutHop nhan="Bỏ qua" tieuDe="Bỏ qua cảnh báo" moTa={r.noi_dung} kieu="chu" action={dongCanhBao} an={{ id: String(r.id), trang_thai: "bo_qua" }} truong={[{ ten: "ly_do", nhan: "Vì sao bỏ qua (ít nhất 10 ký tự)", loai: "nhieu_dong", batBuoc: true, rong: true }]} />}
            </span>
          ) }] : []),
        ]} />
      )}
      {loc.length > ds.length && <p className="mt-2 text-[12.5px] text-muc-3">Đang hiện {ds.length} / {loc.length} cảnh báo, đỏ trước. Lọc theo chi nhánh hoặc mức để xem phần còn lại.</p>}
    </>
  );
}
