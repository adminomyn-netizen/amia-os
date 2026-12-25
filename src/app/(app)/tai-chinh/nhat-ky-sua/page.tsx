import { layNguoiDungDangNhap } from "@/lib/auth";
import { coQuyen, xemGiaVon } from "@/lib/quyen";
import { sb } from "@/lib/db";
import { ngayGioVN } from "@/lib/dinh-dang";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { Bang } from "@/components/ui/Table";
import { Chon } from "@/components/ui/Chon";
import { NgayChon } from "@/components/ui/NgayChon";
import { NUT_PHU } from "@/components/ui/dinh-dang";
import { laySoCanhBao } from "@/lib/canh-bao-kho";
import { cheGiaVon, dongThayDoi, duocXemNhatKy, NHAN_BANG, NHAN_HANH_DONG, type Cot } from "@/lib/nhat-ky-sua";

const GIOI_HAN = 200;
const NGAY = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Nhật ký sửa/xoá chứng từ (kế toán đợt 2, mục 10.2). Chỉ đọc; bảng do trigger ghi (0434). */
export default async function TrangNhatKySua({ searchParams }: { searchParams: Promise<{ bang?: string; nguoi?: string; tu?: string; den?: string }> }) {
  const nd = await layNguoiDungDangNhap();
  const dau = <TieuDeNoi quayLai={{ href: "/tai-chinh", nhan: "Tài chính" }} tieuDe="Nhật ký sửa/xoá" phu="Ghi tự động khi chứng từ bị sửa, huỷ hoặc xoá. Không ai sửa hay xoá được nhật ký này." />;
  if (!duocXemNhatKy(nd.vaiTro, nd.nhanVienId, (await laySoCanhBao()).keToanTruong))
    return <>{dau}<p className="text-[14px] text-muc-3">Chỉ Chủ và Kế toán trưởng xem được màn này.</p></>;

  const sp = await searchParams;
  const bang = sp.bang && sp.bang in NHAN_BANG ? sp.bang : "", nguoi = sp.nguoi && UUID.test(sp.nguoi) ? sp.nguoi : "";
  const tu = sp.tu && NGAY.test(sp.tu) ? sp.tu : "", den = sp.den && NGAY.test(sp.den) ? sp.den : "";
  const xemLuong = coQuyen(nd, "luong.xem"), giaVon = xemGiaVon(nd);
  let q = sb().from("nhat_ky_sua").select("id, bang, ban_ghi_id, hanh_dong, truoc, sau, nguoi_id, luc, ip, ly_do");
  if (bang) q = q.eq("bang", bang);
  if (!xemLuong) q = q.neq("bang", "bang_luong_dong");
  if (nguoi) q = q.eq("nguoi_id", nguoi);
  if (tu) q = q.gte("luc", `${tu}T00:00:00+07:00`);
  if (den) q = q.lte("luc", `${den}T23:59:59.999999+07:00`);
  const [{ data, error }, { data: dsNv }] = await Promise.all([
    q.order("luc", { ascending: false }).order("id", { ascending: false }).limit(GIOI_HAN),
    sb().from("nhan_vien").select("id, ho_ten").order("ho_ten").limit(1000),
  ]);
  const ds = data ?? [];
  const ten = new Map((dsNv ?? []).map((n) => [n.id, n.ho_ten]));
  // Dòng hoá đơn / phiếu thu không có mã riêng: tra mã hoá đơn một lượt.
  const idHd = [...new Set(ds.map((r) => (r.truoc as { hoa_don_id?: string } | null)?.hoa_don_id).filter((x): x is string => !!x))];
  const { data: dsHd } = idHd.length ? await sb().from("hoa_don").select("id, ma").in("id", idHd) : { data: [] };
  const maHd = new Map((dsHd ?? []).map((h) => [h.id, h.ma]));
  return (
    <>
      {dau}
      <form method="get" action="/tai-chinh/nhat-ky-sua" key={`${bang}|${nguoi}|${tu}|${den}`} className="mb-4 flex flex-wrap items-end gap-2">
        <Chon ten="bang" ariaLabel="Loại chứng từ" giaTriMacDinh={bang} className="w-52" luaChon={[{ gia_tri: "", nhan: "Mọi loại chứng từ" }, ...Object.entries(NHAN_BANG).filter(([k]) => xemLuong || k !== "bang_luong_dong").map(([k, v]) => ({ gia_tri: k, nhan: v }))]} />
        <Chon ten="nguoi" ariaLabel="Người làm" giaTriMacDinh={nguoi} className="w-52" luaChon={[{ gia_tri: "", nhan: "Mọi người" }, ...(dsNv ?? []).map((n) => ({ gia_tri: n.id, nhan: n.ho_ten }))]} />
        <NgayChon ten="tu" ariaLabel="Từ ngày" giaTriMacDinh={tu} className="w-40" />
        <NgayChon ten="den" ariaLabel="Đến ngày" giaTriMacDinh={den} className="w-40" />
        <button type="submit" className={`${NUT_PHU} h-10 shrink-0`}>Lọc</button>
      </form>
      {error ? <p role="alert" className="rounded-nho bg-loi-nen px-3 py-2.5 text-[14px] text-loi">Chưa đọc được nhật ký. Tải lại trang.</p> : (
        <Bang noi duLieu={ds} khoa={(r) => String(r.id)} trong="Không có dòng nào khớp bộ lọc." cot={[
          { nhan: "Lúc", hienThi: (r) => ngayGioVN(r.luc) },
          { nhan: "Chứng từ", chinh: true, hienThi: (r) => {
            const goc = (r.truoc ?? {}) as Record<string, unknown>;
            return <div className="text-muc">{NHAN_HANH_DONG[r.hanh_dong]} · {NHAN_BANG[r.bang] ?? r.bang}<div className="text-[12.5px] text-muc-3">{[maHd.get(String(goc.hoa_don_id)), goc.ma ?? (goc.so_phieu ? `PT${goc.so_phieu}` : goc.ten)].filter(Boolean).join(" · ") || r.ban_ghi_id.slice(0, 8)}</div></div>;
          } },
          { nhan: "Người làm", hienThi: (r) => <div>{r.nguoi_id ? ten.get(r.nguoi_id) ?? "Không rõ" : "Không rõ"}{r.ip && <div className="text-[12.5px] text-muc-3">{r.ip}</div>}</div> },
          { nhan: "Thay đổi", hienThi: (r) => {
            const dong = dongThayDoi(cheGiaVon(r.bang, r.truoc as Cot, giaVon), cheGiaVon(r.bang, r.sau as Cot, giaVon), r.hanh_dong === "xoa");
            if (!dong.length) return <span className="text-muc-3">Không có cột được xem</span>;
            const hang = (d: (typeof dong)[number]) => <li key={d.cot} className="break-all"><span className="text-muc-3">{d.cot}:</span> {d.moi === null ? d.cu : `${d.cu} thành ${d.moi}`}</li>;
            return (
              <div className="max-w-md text-left text-[13px]">
                <ul>{dong.slice(0, 4).map(hang)}</ul>
                {dong.length > 4 && <details><summary className="cursor-pointer text-nhan-dam">Xem thêm {dong.length - 4} cột</summary><ul>{dong.slice(4).map(hang)}</ul></details>}
              </div>
            );
          } },
          { nhan: "Lý do", hienThi: (r) => r.ly_do ?? "" },
        ]} />
      )}
      {ds.length === GIOI_HAN && <p className="mt-2 text-[12.5px] text-muc-3">Đang hiện {GIOI_HAN} dòng mới nhất. Lọc theo ngày để xem phần cũ hơn.</p>}
    </>
  );
}
