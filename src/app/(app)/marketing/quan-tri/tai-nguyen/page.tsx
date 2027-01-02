import { yeuCauQuyen } from "@/lib/auth";
import { sb } from "@/lib/db";
import { homNayHCM, ngayVN } from "@/lib/dinh-dang";
import { tenChienDich } from "@/lib/ten-chien-dich";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { NutHop, type Truong } from "@/components/ui/BieuMau";
import { TaiTepTaiNguyen } from "@/components/marketing/TaiTepTaiNguyen";
import {
  LOAI_TAI_NGUYEN, QUYEN_TAI_NGUYEN, banMoiNhat, duocSuaTaiNguyen, duocTaiLenTaiNguyen, duocTaiTaiNguyen, duocXemTaiNguyen, hetHanQuyenSuDung, khopTimTaiNguyen, laLoaiTaiNguyen,
} from "@/lib/mkt-quan-tri";
import { nguoiThaoTac, nhanSuMkt, tenNguoi, thieuBang } from "@/lib/mkt-quan-tri-db";
import { doiTrangThaiTaiNguyen, suaTaiNguyen, themPhienBan, themTaiNguyen } from "./actions";
import { BoLoc, ChuaBat, Khoi } from "../ui";

export const metadata = { title: "Kho tài nguyên · Marketing" };
type TaiNguyen = {
  id: string; ma: string; goc_id: string | null; phien_ban: number; ten: string; loai: string; the: string[]; dich_vu: string | null; chien_dich_id: string | null; link: string | null;
  duong_dan: string | null; ten_tep: string | null; mime: string | null; kich_thuoc: number | null; chu_so_huu_id: string | null; quyen: string; tu_lieu_khach: boolean;
  han_quyen_su_dung: string | null; trang_thai: string; ghi_chu: string | null; tao_boi: string | null; tao_luc: string;
};
const kb = (n: number | null) => (n == null ? "" : n >= 1048576 ? `${(n / 1048576).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/** Kho tài nguyên MKT (đặc tả 11): source, ảnh, video, guideline. Tìm theo tên / thẻ / dịch vụ, lọc loại / chiến dịch, xem trước ảnh, tải (có nhật ký), phiên bản, lưu trữ.
 *  Quyền xem / tải kiểm ở máy chủ trên từng tài nguyên; tư liệu khách hàng không bao giờ để cả phòng xem. */
export default async function TrangTaiNguyen({ searchParams }: { searchParams: Promise<{ q?: string; loai?: string; cd?: string; tt?: string }> }) {
  const nd = await yeuCauQuyen("mkt.xem");
  const sp = await searchParams, ng = await nguoiThaoTac(nd), db = sb(), hom = homNayHCM(), taiLen = duocTaiLenTaiNguyen(ng);
  const tt = sp.tt === "luu_tru" ? "luu_tru" : "dang_dung";
  let q = db.from("mkt_tai_nguyen").select("id, ma, goc_id, phien_ban, ten, loai, the, dich_vu, chien_dich_id, link, duong_dan, ten_tep, mime, kich_thuoc, chu_so_huu_id, quyen, tu_lieu_khach, han_quyen_su_dung, trang_thai, ghi_chu, tao_boi, tao_luc").eq("trang_thai", tt).order("tao_luc", { ascending: false }).limit(3000);
  if (sp.loai && laLoaiTaiNguyen(sp.loai)) q = q.eq("loai", sp.loai);
  if (sp.cd) q = q.eq("chien_dich_id", sp.cd);
  const [{ data, error }, { data: cd }, nhanSu] = await Promise.all([q, db.from("chien_dich").select("id, ten").order("tao_luc", { ascending: false }).limit(500), nhanSuMkt()]);
  const coBang = !thieuBang(error);
  // Lọc quyền ở máy chủ trước khi dựng trang: dòng không được xem không ra khỏi máy chủ.
  const ds = ((data ?? []) as TaiNguyen[]).filter((t) => duocXemTaiNguyen(t, ng));
  const nhom = banMoiNhat(ds).filter(({ moi }) => khopTimTaiNguyen(moi, sp.q ?? ""));
  const tenCd = new Map((cd ?? []).map((c) => [c.id, tenChienDich(c.ten)]));
  const ten = await tenNguoi(ds.map((t) => t.chu_so_huu_id ?? t.tao_boi));
  const lcCd = [{ gia_tri: "", nhan: "—" }, ...(cd ?? []).map((c) => ({ gia_tri: c.id, nhan: tenChienDich(c.ten) }))];
  const truong: Truong[] = [
    { ten: "ten", nhan: "Tên", loai: "chu", batBuoc: true, rong: true }, { ten: "loai", nhan: "Loại", loai: "chon", batBuoc: true, luaChon: Object.entries(LOAI_TAI_NGUYEN).map(([gia_tri, nhan]) => ({ gia_tri, nhan })) },
    { ten: "link", nhan: "Link (Drive, Canva, YouTube...)", loai: "chu", rong: true, ghiChu: "Video / file nguồn nặng: dán link. Ảnh, PDF ≤ 10 MB: lưu xong bấm Tải tệp trên dòng." },
    { ten: "the", nhan: "Thẻ (cách nhau dấu phẩy)", loai: "chu", rong: true }, { ten: "dich_vu", nhan: "Dịch vụ", loai: "chu" },
    { ten: "chien_dich_id", nhan: "Chiến dịch", loai: "chon", luaChon: lcCd },
    { ten: "chu_so_huu_id", nhan: "Chủ sở hữu", loai: "chon", luaChon: [{ gia_tri: "", nhan: "Người tạo" }, ...nhanSu.map((n) => ({ gia_tri: n.id, nhan: n.ho_ten }))] },
    { ten: "quyen", nhan: "Quyền truy cập", loai: "chon", luaChon: Object.entries(QUYEN_TAI_NGUYEN).map(([gia_tri, nhan]) => ({ gia_tri, nhan })) },
    { ten: "tu_lieu_khach", nhan: "Tư liệu khách hàng (ảnh / video khách)", loai: "chon", luaChon: [{ gia_tri: "0", nhan: "Không" }, { gia_tri: "1", nhan: "Có: chỉ trưởng marketing + Sếp xem / tải (người đưa lên cũng không)" }] },
    { ten: "han_quyen_su_dung", nhan: "Hạn quyền sử dụng", loai: "ngay", ghiChu: "Trống = không thời hạn." }, { ten: "ghi_chu", nhan: "Ghi chú", loai: "nhieu_dong", rong: true },
  ];
  return (
    <div>
      <TieuDeNoi quayLai={{ href: "/marketing/quan-tri", nhan: "Tổng quan" }} tieuDe="Kho tài nguyên" phu="Source, ảnh, video, guideline của phòng. Video / file nặng dán link; ảnh, PDF ≤ 10 MB lưu kho riêng tư, mở bằng link ký ngắn hạn. Tư liệu khách hàng chỉ trưởng marketing + Sếp xem / tải. Tải lên cần quyền riêng “Tải tài nguyên lên” (mặc định, chỉnh được ở màn Phân quyền).">
        {coBang && taiLen && <NutHop nhan="Thêm tài nguyên" tieuDe="Thêm tài nguyên" action={themTaiNguyen} truong={truong} rong giaTri={{ loai: "anh", quyen: "phong", tu_lieu_khach: "0", chu_so_huu_id: "" }} />}
      </TieuDeNoi>
      {!coBang && <ChuaBat chu="Chưa có dữ liệu, chờ bật phân hệ: bảng Kho tài nguyên chưa có trên cơ sở dữ liệu (chờ Sếp duyệt chạy migration 0488)." />}
      <BoLoc action="/marketing/quan-tri/tai-nguyen" nutXoa="/marketing/quan-tri/tai-nguyen" o={[
        { ten: "loai", nhan: "Loại", loai: "chon", gt: sp.loai, lc: [{ gia_tri: "", nhan: "Tất cả" }, ...Object.entries(LOAI_TAI_NGUYEN).map(([gia_tri, nhan]) => ({ gia_tri, nhan }))] },
        { ten: "cd", nhan: "Chiến dịch", loai: "chon", gt: sp.cd, lc: [{ gia_tri: "", nhan: "Tất cả" }, ...lcCd.slice(1)] },
        { ten: "tt", nhan: "Trạng thái", loai: "chon", gt: tt, lc: [{ gia_tri: "dang_dung", nhan: "Đang dùng" }, { gia_tri: "luu_tru", nhan: "Lưu trữ" }] },
      ]} />
      <form action="/marketing/quan-tri/tai-nguyen" className="-mt-2 mb-4 flex gap-2">
        {sp.loai && <input type="hidden" name="loai" value={sp.loai} />}{sp.cd && <input type="hidden" name="cd" value={sp.cd} />}{tt !== "dang_dung" && <input type="hidden" name="tt" value={tt} />}
        <input name="q" defaultValue={sp.q} placeholder="Tìm tên, thẻ, dịch vụ, mã…" aria-label="Tìm tài nguyên" className="w-full max-w-md rounded-nho border border-vien-dam bg-transparent px-2.5 py-1.5 text-[13.5px]" />
        <button className="h-[34px] rounded-nho border border-vien-dam px-4 text-[13.5px] text-muc-2">Tìm</button>
      </form>
      {coBang && (
        <Khoi tieuDe={`Tài nguyên (${nhom.length})`}>
          {!nhom.length ? <p className="text-[13.5px] text-muc-3">Không có tài nguyên phù hợp.</p> : (
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {nhom.map(({ moi: t, cu }) => {
                const taiDuoc = duocTaiTaiNguyen(t, ng, hom), sua = duocSuaTaiNguyen(t, ng), het = hetHanQuyenSuDung(t.han_quyen_su_dung, hom);
                return (
                  <li key={t.id} className="flex flex-col rounded-hop border border-vien p-3 text-[13px]">
                    {t.duong_dan && t.mime?.startsWith("image/") && taiDuoc && (
                      // eslint-disable-next-line @next/next/no-img-element -- ảnh riêng tư qua link ký 60 giây, không qua bộ tối ưu ảnh
                      <img src={`/api/mkt-tai-nguyen/${t.id}`} alt={t.ten} loading="lazy" className="mb-2 h-36 w-full rounded-nho bg-giay-tram object-cover" />
                    )}
                    <b className="text-[14px] text-muc">{t.ten}</b>
                    <span className="text-muc-3">{t.ma} · V{t.phien_ban} · {LOAI_TAI_NGUYEN[t.loai as keyof typeof LOAI_TAI_NGUYEN] ?? t.loai}{t.dich_vu && ` · ${t.dich_vu}`}{t.chien_dich_id && ` · ${tenCd.get(t.chien_dich_id) ?? ""}`}</span>
                    <span className="text-muc-3">Chủ sở hữu: {ten.get(t.chu_so_huu_id ?? t.tao_boi ?? "") ?? "—"} · {QUYEN_TAI_NGUYEN[t.quyen as keyof typeof QUYEN_TAI_NGUYEN] ?? t.quyen}</span>
                    {!!t.the.length && <span className="mt-1 flex flex-wrap gap-1">{t.the.map((x) => <span key={x} className="rounded bg-giay-tram px-1.5 text-[11.5px] text-muc-2">#{x}</span>)}</span>}
                    <span className="mt-1 flex flex-wrap gap-1.5">
                      {t.tu_lieu_khach && <NhanTrangThai kieu="loi">Tư liệu khách hàng</NhanTrangThai>}
                      {t.han_quyen_su_dung && <NhanTrangThai kieu={het ? "loi" : "tram"}>{het ? "Hết hạn quyền sử dụng" : "Quyền dùng đến"} {ngayVN(t.han_quyen_su_dung)}</NhanTrangThai>}
                      {!t.link && !t.duong_dan && <NhanTrangThai kieu="cho">Chưa có tệp / link</NhanTrangThai>}
                    </span>
                    {t.ghi_chu && <span className="mt-1 text-muc-2">{t.ghi_chu}</span>}
                    <span className="mt-2 flex flex-wrap items-center gap-2">
                      {t.link && <a href={t.link} target="_blank" rel="noopener noreferrer" className="text-nhan-dam hover:underline">Mở link</a>}
                      {t.duong_dan && (taiDuoc
                        ? <><a href={`/api/mkt-tai-nguyen/${t.id}`} target="_blank" rel="noopener noreferrer" className="text-nhan-dam hover:underline">Xem</a><a href={`/api/mkt-tai-nguyen/${t.id}?tai=1`} className="text-nhan-dam hover:underline">Tải ({kb(t.kich_thuoc)})</a></>
                        : <span className="text-muc-3">{het ? "Hết hạn quyền sử dụng: chỉ quản trị tải" : "Không có quyền tải"}</span>)}
                      {sua && !t.duong_dan && !t.link && taiLen && <TaiTepTaiNguyen id={t.id} />}
                      {sua && <NutHop kieu="chu" nhan="Sửa" tieuDe={`Sửa ${t.ma}`} an={{ id: t.id }} action={suaTaiNguyen} truong={truong} rong giaTri={{ ten: t.ten, loai: t.loai, link: t.link ?? "", the: t.the.join(", "), dich_vu: t.dich_vu ?? "", chien_dich_id: t.chien_dich_id ?? "", chu_so_huu_id: t.chu_so_huu_id ?? "", quyen: t.quyen, tu_lieu_khach: t.tu_lieu_khach ? "1" : "0", han_quyen_su_dung: t.han_quyen_su_dung ?? "", ghi_chu: t.ghi_chu ?? "" }} />}
                      {sua && taiLen && <NutHop kieu="chu" nhan="Phiên bản mới" tieuDe={`Phiên bản mới cho ${t.ten}`} an={{ id: t.id }} action={themPhienBan} truong={[{ ten: "link", nhan: "Link bản mới (hoặc để trống rồi Tải tệp)", loai: "chu", rong: true }, { ten: "ghi_chu", nhan: "Thay đổi gì", loai: "nhieu_dong", rong: true }]} />}
                      {sua && <NutHop kieu="chu" nguy={tt === "dang_dung"} nhan={tt === "dang_dung" ? "Lưu trữ" : "Dùng lại"} tieuDe={tt === "dang_dung" ? "Lưu trữ tài nguyên?" : "Dùng lại tài nguyên?"} an={{ id: t.id, den: tt === "dang_dung" ? "luu_tru" : "dang_dung" }} action={doiTrangThaiTaiNguyen} xacNhan={tt === "dang_dung" ? "Chuyển cả các phiên bản vào Lưu trữ (không xoá)." : "Đưa lại vào danh sách đang dùng."} />}
                    </span>
                    {!!cu.length && (
                      <details className="mt-2 text-[12.5px] text-muc-2"><summary className="cursor-pointer text-muc-3">{cu.length} phiên bản cũ</summary>
                        <ul className="mt-1 grid gap-0.5">{cu.map((c) => (
                          <li key={c.id}>V{c.phien_ban} · {ngayVN(c.tao_luc.slice(0, 10))}{c.ghi_chu && ` · ${c.ghi_chu}`}{c.link && <> · <a href={c.link} target="_blank" rel="noopener noreferrer" className="text-nhan-dam hover:underline">link</a></>}{c.duong_dan && duocTaiTaiNguyen(c, ng, hom) && <> · <a href={`/api/mkt-tai-nguyen/${c.id}?tai=1`} className="text-nhan-dam hover:underline">tải</a></>}</li>
                        ))}</ul>
                      </details>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Khoi>
      )}
    </div>
  );
}
