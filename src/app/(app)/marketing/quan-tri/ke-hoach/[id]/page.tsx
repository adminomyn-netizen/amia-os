import Link from "next/link";
import { notFound } from "next/navigation";
import { yeuCauQuyen } from "@/lib/auth";
import { sb } from "@/lib/db";
import { ngayGioVN, ngayVN, tienVN } from "@/lib/dinh-dang";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { Bang } from "@/components/ui/Table";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { NutHop, type Truong } from "@/components/ui/BieuMau";
import { tenChienDich } from "@/lib/ten-chien-dich";
import { KY_KE_HOACH, LOAI_VIEC, TT_KE_HOACH, TT_VIEC, canPhienBan, kiemChuyenKeHoach, laQuanTriPhong, soSanhKeHoach, suaDuocKeHoach } from "@/lib/mkt-quan-tri";
import { nguoiThaoTac, nhanSuMkt, tenNguoi, thieuBang } from "@/lib/mkt-quan-tri-db";
import { chuyenKeHoach, luuDong, luuKeHoach, saoChepKyKe, taoViecTuKeHoach, xoaDong } from "../actions";
import { truongKeHoach } from "../truong";
import { ChuaBat, Khoi, ThanhTienDo } from "../../ui";

export const metadata = { title: "Chi tiết kế hoạch · Marketing" };
const NUT: Record<string, { den: string; nhan: string }[]> = {
  nhap: [{ den: "da_gui", nhan: "Gửi duyệt" }], da_gui: [{ den: "da_duyet", nhan: "Duyệt" }, { den: "nhap", nhan: "Trả về nháp" }],
  da_duyet: [{ den: "dang_chay", nhan: "Bắt đầu chạy" }, { den: "da_dong", nhan: "Đóng" }], dang_chay: [{ den: "da_dong", nhan: "Đóng kế hoạch" }],
};

export default async function TrangChiTietKeHoach({ params }: { params: Promise<{ id: string }> }) {
  const nd = await yeuCauQuyen("mkt.xem");
  const { id } = await params, ng = await nguoiThaoTac(nd), db = sb();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data: kh, error } = await db.from("mkt_ke_hoach").select("id, ma, ten, ky_loai, tu, den, muc_tieu, owner_id, kenh, dich_vu, chi_nhanh_id, san_luong_muc_tieu, ngan_sach_du_kien, trang_thai, phien_ban, sao_tu_id, tao_boi, duyet_boi, duyet_luc, gui_luc").eq("id", id).maybeSingle();
  if (thieuBang(error)) return <div><TieuDeNoi quayLai={{ href: "/marketing/quan-tri/ke-hoach", nhan: "Kế hoạch" }} tieuDe="Chi tiết kế hoạch" /><ChuaBat chu="Chưa có dữ liệu, chờ bật phân hệ (migration 0486)." /></div>;
  if (!kh) notFound();
  const [{ data: dong }, { data: pb }, nhanSu, { data: cd }, { data: cn }] = await Promise.all([
    db.from("mkt_ke_hoach_dong").select("id, ma, tieu_de, loai, kenh, dich_vu, nguoi_lam_id, chien_dich_id, ngay, so_luong, don_vi, ngan_sach, ghi_chu").eq("ke_hoach_id", id).order("ma"),
    db.from("mkt_ke_hoach_phien_ban").select("id, phien_ban, ly_do, nguoi_id, luc").eq("ke_hoach_id", id).order("phien_ban", { ascending: false }),
    nhanSuMkt(), db.from("chien_dich").select("id, ten").order("tao_luc", { ascending: false }).limit(300), db.from("chi_nhanh").select("id, ten").eq("hoat_dong", true).order("thu_tu"),
  ]);
  const ds = dong ?? [];
  const { data: viec } = ds.length ? await db.from("mkt_viec").select("id, ma, ke_hoach_dong_id, trang_thai, so_luong, noi_dung_id").in("ke_hoach_dong_id", ds.map((d) => d.id)) : { data: [] };
  const ndIds = (viec ?? []).map((v) => v.noi_dung_id).filter((x): x is string => !!x);
  const { data: noiDung } = ndIds.length ? await db.from("noi_dung_mkt").select("id, ngay_dang, link_bai").in("id", ndIds) : { data: [] };
  const daDang = new Map((noiDung ?? []).map((n) => [n.id, !!(n.ngay_dang || n.link_bai)]));
  const ss = soSanhKeHoach(ds.map((d) => ({ id: d.id, so_luong: d.so_luong == null ? null : Number(d.so_luong) })), (viec ?? []).map((v) => ({ ke_hoach_dong_id: v.ke_hoach_dong_id, trang_thai: v.trang_thai, so_luong: v.so_luong == null ? null : Number(v.so_luong), da_dang: v.noi_dung_id ? daDang.get(v.noi_dung_id) ?? false : null })));
  const ten = await tenNguoi([kh.owner_id, kh.tao_boi, kh.duyet_boi, ...ds.map((d) => d.nguoi_lam_id), ...(pb ?? []).map((p) => p.nguoi_id)]);
  const tenCd = new Map((cd ?? []).map((c) => [c.id, tenChienDich(c.ten)]));
  const laLap = kh.tao_boi === nd.nhanVienId;
  const sua = (laQuanTriPhong(ng) || (ng.sua && (laLap || kh.owner_id === nd.nhanVienId))) && suaDuocKeHoach(kh.trang_thai) && kh.trang_thai !== "da_gui";
  const canLyDo = canPhienBan(kh.trang_thai);
  const lyDo: Truong[] = canLyDo ? [{ ten: "ly_do", nhan: "Lý do điều chỉnh (kế hoạch đã duyệt, lưu phiên bản cũ)", loai: "nhieu_dong", rong: true, batBuoc: true }] : [];
  const nut = (NUT[kh.trang_thai] ?? []).filter((b) => "ok" in kiemChuyenKeHoach(kh.trang_thai, b.den, { ng, laNguoiLap: laLap, soDong: ds.length }));
  const tongMt = ss.reduce((s, x) => s + x.mucTieu, 0), tongNt = ss.reduce((s, x) => s + x.nghiemThu, 0), chuaViec = ss.filter((x) => !x.coViec).length;
  const coDang = ss.some((x) => x.daDang != null), tongDang = ss.reduce((s, x) => s + (x.daDang ?? 0), 0);
  const truongDong: Truong[] = [
    { ten: "tieu_de", nhan: "Nội dung", loai: "chu", batBuoc: true, rong: true },
    { ten: "loai", nhan: "Loại", loai: "chon", luaChon: Object.entries(LOAI_VIEC).map(([gia_tri, nhan]) => ({ gia_tri, nhan })) },
    { ten: "ngay", nhan: "Ngày (hạn)", loai: "ngay" }, { ten: "nguoi_lam_id", nhan: "Nhân sự", loai: "chon", luaChon: [{ gia_tri: "", nhan: "Chưa giao" }, ...nhanSu.map((n) => ({ gia_tri: n.id, nhan: n.ho_ten }))] },
    { ten: "kenh", nhan: "Kênh", loai: "chu" }, { ten: "dich_vu", nhan: "Dịch vụ", loai: "chu" },
    { ten: "chien_dich_id", nhan: "Chiến dịch", loai: "chon", luaChon: [{ gia_tri: "", nhan: "—" }, ...(cd ?? []).map((c) => ({ gia_tri: c.id, nhan: tenChienDich(c.ten) }))] },
    { ten: "so_luong", nhan: "Số lượng", loai: "chu", goiY: "Trống = 1" }, { ten: "don_vi", nhan: "Đơn vị", loai: "chu" }, { ten: "ngan_sach", nhan: "Ngân sách", loai: "tien" },
    { ten: "ghi_chu", nhan: "Brief / ghi chú (thành brief của việc)", loai: "nhieu_dong", rong: true }, ...lyDo,
  ];
  return (
    <div>
      <TieuDeNoi quayLai={{ href: "/marketing/quan-tri/ke-hoach", nhan: "Kế hoạch" }} tieuDe={kh.ten}
        phu={<span className="flex flex-wrap items-center gap-2">{kh.ma} · {KY_KE_HOACH[kh.ky_loai as keyof typeof KY_KE_HOACH]} {ngayVN(kh.tu)} – {ngayVN(kh.den)}<NhanTrangThai kieu={TT_KE_HOACH[kh.trang_thai]?.kieu}>{TT_KE_HOACH[kh.trang_thai]?.ten}</NhanTrangThai>{kh.phien_ban > 1 && <span>phiên bản {kh.phien_ban}</span>}</span>}>
        {nut.map((b) => <NutHop key={b.den} kieu={b.den === "nhap" || b.den === "da_dong" ? "phu" : "chinh"} nhan={b.nhan} tieuDe={`${b.nhan}?`} an={{ ke_hoach_id: id, den: b.den }} action={chuyenKeHoach} xacNhan={`${b.nhan} kế hoạch ${kh.ma}?`} nhanLuu={b.nhan} />)}
        {["da_duyet", "dang_chay"].includes(kh.trang_thai) && (ng.sua || laQuanTriPhong(ng)) && chuaViec > 0 && <NutHop nhan={`Tạo ${chuaViec} việc từ kế hoạch`} tieuDe="Tạo việc hàng loạt" an={{ ke_hoach_id: id }} action={taoViecTuKeHoach} xacNhan={`Tạo việc (Nháp) cho ${chuaViec} dòng chưa có việc. Dòng đã có việc bỏ qua, bấm lại không tạo trùng.`} nhanLuu="Tạo việc" />}
        {ng.sua && <NutHop kieu="phu" nhan="Sao chép sang kỳ sau" tieuDe="Sao chép sang kỳ kế tiếp" an={{ ke_hoach_id: id }} action={saoChepKyKe} xacNhan="Tạo kế hoạch Nháp cho kỳ kế tiếp với cùng các dòng (dời ngày), không mang việc đã tạo." nhanLuu="Sao chép" />}
      </TieuDeNoi>
      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div>
          <Khoi tieuDe={`Dòng kế hoạch (${ds.length})`} phu="Mỗi dòng có mã riêng; việc sinh từ dòng gắn mã đó nên tạo lại không trùng.">
            <Bang duLieu={ds} khoa={(d) => d.id} trong="Chưa có dòng nào."
              cot={[
                { nhan: "Dòng", chinh: true, hienThi: (d) => <div><b>{d.ma}</b> · {d.tieu_de}<div className="text-[12.5px] text-muc-3">{LOAI_VIEC[d.loai as keyof typeof LOAI_VIEC] ?? d.loai}{d.kenh && ` · ${d.kenh}`}{d.dich_vu && ` · ${d.dich_vu}`}{d.chien_dich_id && ` · ${tenCd.get(d.chien_dich_id) ?? ""}`}</div></div> },
                { nhan: "Ngày", hienThi: (d) => ngayVN(d.ngay) }, { nhan: "Nhân sự", hienThi: (d) => (d.nguoi_lam_id ? ten.get(d.nguoi_lam_id) ?? "" : "Chưa giao") },
                { nhan: "KH / nghiệm thu", phai: true, hienThi: (d) => { const s = ss.find((x) => x.dongId === d.id)!; return <span className="tabular-nums">{s.mucTieu} / {s.nghiemThu}{s.daDang != null && <span className="block text-[12px] text-muc-3">đã đăng {s.daDang}</span>}</span>; } },
                { nhan: "Việc", hienThi: (d) => { const v = (viec ?? []).find((x) => x.ke_hoach_dong_id === d.id); return v ? <Link className="text-nhan-dam hover:underline" href={`/marketing/quan-tri/viec/${v.id}`}>{v.ma} · {TT_VIEC[v.trang_thai]?.ten}</Link> : <span className="text-muc-3">Chưa tạo</span>; } },
                { nhan: "", hienThi: (d) => sua ? (
                  <div className="flex justify-end gap-2">
                    <NutHop kieu="chu" nhan="Sửa" tieuDe={`Sửa dòng ${d.ma}`} an={{ ke_hoach_id: id }} action={luuDong} truong={truongDong} rong giaTri={{ id: d.id, tieu_de: d.tieu_de, loai: d.loai, ngay: d.ngay ?? "", nguoi_lam_id: d.nguoi_lam_id ?? "", kenh: d.kenh ?? "", dich_vu: d.dich_vu ?? "", chien_dich_id: d.chien_dich_id ?? "", so_luong: d.so_luong == null ? "" : String(d.so_luong), don_vi: d.don_vi ?? "", ngan_sach: d.ngan_sach ?? 0, ghi_chu: d.ghi_chu ?? "" }} />
                    {!(viec ?? []).some((x) => x.ke_hoach_dong_id === d.id) && <NutHop kieu="chu" nguy nhan="Xoá" tieuDe={`Xoá dòng ${d.ma}?`} an={{ ke_hoach_id: id, id: d.id }} action={xoaDong} truong={lyDo} xacNhan={canLyDo ? undefined : "Xoá dòng kế hoạch này?"} nhanLuu="Xoá" />}
                  </div>
                ) : null },
              ]} />
            {sua && <div className="mt-3"><NutHop kieu="phu" nhan="Thêm dòng" tieuDe="Thêm dòng kế hoạch" an={{ ke_hoach_id: id }} action={luuDong} truong={truongDong} rong giaTri={{ loai: "content", ngay: kh.tu, nguoi_lam_id: "", chien_dich_id: "" }} /></div>}
          </Khoi>
        </div>
        <div>
          <Khoi tieuDe="Kế hoạch so với thực tế" phu="Thực tế = việc sinh từ dòng đã NGHIỆM THU. Đã đăng chỉ hiện khi việc gắn nội dung.">
            <ThanhTienDo nhan={`Nghiệm thu ${tongNt} / ${tongMt}`} pt={tongMt ? Math.round((tongNt / tongMt) * 1000) / 10 : null} />
            <dl className="mt-3 grid gap-1.5 text-[13.5px]">
              <div className="flex justify-between"><dt className="text-muc-3">Sản lượng mục tiêu (kế hoạch)</dt><dd>{kh.san_luong_muc_tieu == null ? "—" : Number(kh.san_luong_muc_tieu).toLocaleString("vi-VN")}</dd></div>
              <div className="flex justify-between"><dt className="text-muc-3">Đã đăng</dt><dd>{coDang ? tongDang : "N/A"}</dd></div>
              <div className="flex justify-between"><dt className="text-muc-3">Dòng chưa có việc</dt><dd>{chuaViec}</dd></div>
              <div className="flex justify-between"><dt className="text-muc-3">Ngân sách dự kiến</dt><dd>{kh.ngan_sach_du_kien == null ? "—" : tienVN(kh.ngan_sach_du_kien)}</dd></div>
            </dl>
          </Khoi>
          <Khoi tieuDe="Thông tin">
            <dl className="grid gap-1.5 text-[13.5px]">
              {([["Chủ sở hữu", kh.owner_id ? ten.get(kh.owner_id) : "—"], ["Người lập", kh.tao_boi ? ten.get(kh.tao_boi) : "—"], ["Kênh", kh.kenh ?? "—"], ["Dịch vụ", kh.dich_vu ?? "—"],
                ["Duyệt", kh.duyet_boi ? `${ten.get(kh.duyet_boi)} · ${ngayGioVN(kh.duyet_luc)}` : "—"]] as [string, string | undefined][]).map(([k, v]) => <div key={k} className="flex justify-between gap-3"><dt className="text-muc-3">{k}</dt><dd className="text-right">{v}</dd></div>)}
            </dl>
            {kh.muc_tieu && <p className="mt-2 whitespace-pre-wrap text-[13.5px]">{kh.muc_tieu}</p>}
            {kh.sao_tu_id && <Link className="mt-2 block text-[13px] text-nhan-dam hover:underline" href={`/marketing/quan-tri/ke-hoach/${kh.sao_tu_id}`}>Sao chép từ kế hoạch kỳ trước</Link>}
            {sua && <div className="mt-3"><NutHop kieu="phu" nhan={canLyDo ? "Điều chỉnh" : "Sửa"} tieuDe={canLyDo ? "Điều chỉnh kế hoạch đã duyệt" : "Sửa kế hoạch"} action={luuKeHoach} rong
              truong={[...truongKeHoach(nhanSu, cn ?? []).filter((t) => t.ten !== "ngay_trong_ky"), { ten: "tu", nhan: "Từ", loai: "ngay", batBuoc: true }, { ten: "den", nhan: "Đến", loai: "ngay", batBuoc: true }, ...lyDo]}
              giaTri={{ id, ten: kh.ten, ky_loai: kh.ky_loai, tu: kh.tu, den: kh.den, owner_id: kh.owner_id ?? "", kenh: kh.kenh ?? "", dich_vu: kh.dich_vu ?? "", chi_nhanh_id: kh.chi_nhanh_id ?? "", san_luong_muc_tieu: kh.san_luong_muc_tieu == null ? "" : String(kh.san_luong_muc_tieu), ngan_sach_du_kien: kh.ngan_sach_du_kien ?? 0, muc_tieu: kh.muc_tieu ?? "" }} /></div>}
          </Khoi>
          <Khoi tieuDe="Phiên bản điều chỉnh" phu="Bản chụp trước mỗi lần điều chỉnh kế hoạch đã duyệt.">
            {!pb?.length ? <p className="text-[13.5px] text-muc-3">Chưa điều chỉnh lần nào.</p> : <ul className="grid gap-1.5 text-[13px]">{pb.map((p) => <li key={p.id}><b>V{p.phien_ban}</b> · {ngayGioVN(p.luc)} · {p.nguoi_id ? ten.get(p.nguoi_id) : ""}<span className="block text-muc-3">{p.ly_do}</span></li>)}</ul>}
          </Khoi>
        </div>
      </div>
    </div>
  );
}
