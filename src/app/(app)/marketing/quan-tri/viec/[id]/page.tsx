import Link from "next/link";
import { notFound } from "next/navigation";
import { yeuCauQuyen } from "@/lib/auth";
import { sb } from "@/lib/db";
import { ngayGioVN, ngayVN } from "@/lib/dinh-dang";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { NutHop } from "@/components/ui/BieuMau";
import { tenChienDich } from "@/lib/ten-chien-dich";
import {
  BUOC_TIEP, LOAI_VIEC, TEN_CAP_NGHIEM_THU, TT_VIEC, UU_TIEN, kiemChuyen, laQuanTriPhong, lienQuan, nghiemThuHieuLuc, quaHan, quyenNghiemThu, xemCaPhong,
} from "@/lib/mkt-quan-tri";
import { COT_VIEC, bayGio, layChan, laySo, nguoiThaoTac, nhanSuMkt, tenNguoi, thieuBang, type Viec } from "@/lib/mkt-quan-tri-db";
import { banGiaoPhienBan, chuyenTrangThai, datChan, doiHan, gopYPhienBan, luuViec, moLaiNghiemThu, nghiemThuViec, themPhuThuoc } from "../../actions";
import { ChuaBat, Khoi, truongViec } from "../../ui";

export const metadata = { title: "Chi tiết việc · Marketing" };

export default async function TrangChiTietViec({ params }: { params: Promise<{ id: string }> }) {
  const nd = await yeuCauQuyen("mkt.xem");
  const { id } = await params, ng = await nguoiThaoTac(nd), db = sb(), bay = bayGio();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data, error } = await db.from("mkt_viec").select(COT_VIEC).eq("id", id).maybeSingle();
  if (thieuBang(error)) return <div><TieuDeNoi quayLai={{ href: "/marketing/quan-tri/viec", nhan: "Điều phối" }} tieuDe="Chi tiết việc" /><ChuaBat chu="Chưa có dữ liệu, chờ bật phân hệ (migration 0486)." /></div>;
  const v = data as unknown as Viec | null;
  if (!v || (!xemCaPhong(ng) && !lienQuan(v, ng.nhanVienId))) notFound();
  const [{ data: bg }, { data: ls }, { data: pt }, { so }, chan, nhanSu, { data: cd }, { data: hm }] = await Promise.all([
    db.from("mkt_ban_giao").select("id, phien_ban, link, ghi_chu, nguoi_nop_id, luc").eq("viec_id", id).order("phien_ban").limit(200),
    db.from("mkt_viec_lich_su").select("id, tu_trang_thai, den_trang_thai, han_cu, han_moi, ly_do, nguoi_id, luc").eq("viec_id", id).order("luc").limit(300),
    db.from("mkt_viec_phu_thuoc").select("can_truoc_id").eq("viec_id", id),
    laySo({ viecIds: [id] }), layChan([id]), nhanSuMkt(),
    db.from("chien_dich").select("id, ten").order("tao_luc", { ascending: false }).limit(300),
    v.chien_dich_id ? db.from("mkt_cd_hang_muc").select("id, ten").eq("chien_dich_id", v.chien_dich_id) : Promise.resolve({ data: [] as { id: string; ten: string }[] }),
  ]);
  const { data: gy } = bg?.length ? await db.from("mkt_ban_giao_gop_y").select("id, ban_giao_id, nguoi_id, noi_dung, yeu_cau_sua, luc").in("ban_giao_id", bg.map((b) => b.id)).order("luc") : { data: [] };
  const { data: truoc } = pt?.length ? await db.from("mkt_viec").select("id, ma, tieu_de, trang_thai").in("id", pt.map((p) => p.can_truoc_id)) : { data: [] };
  const ten = await tenNguoi([v.nguoi_lam_id, v.nguoi_tao_id, v.nguoi_duyet_id, ...(bg ?? []).map((b) => b.nguoi_nop_id), ...(ls ?? []).map((l) => l.nguoi_id), ...(gy ?? []).map((g) => g.nguoi_id)]);
  const nt = nghiemThuHieuLuc(so, id), dangChan = chan.get(id);
  const gia = { coBanGiao: !!bg?.length, coBanGiaoSauYeuCauSua: true, phuThuocXong: true, lyDo: "x", gopY: "x" };
  const buoc = (BUOC_TIEP[v.trang_thai] ?? []).filter((b) => "ok" in kiemChuyen(v, b.den, ng, gia));
  const duocNt = v.trang_thai === "da_duyet" && "ok" in quyenNghiemThu(v, ng);
  const duocMoLai = v.trang_thai === "hoan_thanh" && "ok" in quyenNghiemThu(v, ng);
  const lq = lienQuan(v, ng.nhanVienId) || laQuanTriPhong(ng);
  const giao = v.nguoi_tao_id === ng.nhanVienId || laQuanTriPhong(ng);
  const moTa: [string, React.ReactNode][] = [
    ["Loại", LOAI_VIEC[v.loai as keyof typeof LOAI_VIEC] ?? v.loai], ["Ưu tiên", UU_TIEN[v.uu_tien as keyof typeof UU_TIEN] ?? v.uu_tien],
    ["Người phụ trách", v.nguoi_lam_id ? ten.get(v.nguoi_lam_id) : "Chưa giao"], ["Người giao", v.nguoi_tao_id ? ten.get(v.nguoi_tao_id) : "—"],
    ["Người duyệt", v.nguoi_duyet_id ? ten.get(v.nguoi_duyet_id) : "Theo quyền duyệt MKT"],
    ["Bắt đầu / hạn", `${v.bat_dau ? ngayVN(v.bat_dau) : "—"} → ${v.han ? ngayVN(v.han) : "—"}${v.han_goc && v.han_goc !== v.han ? ` (hạn gốc ${ngayVN(v.han_goc)})` : ""}`],
    ["Chiến dịch", v.chien_dich_id ? <Link className="text-nhan-dam hover:underline" href={`/marketing/chien-dich/${v.chien_dich_id}`}>{tenChienDich((cd ?? []).find((c) => c.id === v.chien_dich_id)?.ten ?? "")}</Link> : "—"],
    ["Độ phức tạp / số lượng", `${v.do_phuc_tap ?? "Chưa chọn"} · ${v.so_luong ?? 1} ${v.don_vi ?? "sản phẩm"}`], ["Giờ dự kiến", v.gio_du_kien == null ? "—" : String(v.gio_du_kien)],
    ["Cấp nghiệm thu", TEN_CAP_NGHIEM_THU[v.cap_nghiem_thu as keyof typeof TEN_CAP_NGHIEM_THU] ?? v.cap_nghiem_thu], ["Việc cha", v.viec_cha_id ? <Link className="text-nhan-dam hover:underline" href={`/marketing/quan-tri/viec/${v.viec_cha_id}`}>Mở việc cha</Link> : "—"],
  ];
  const an = { id };
  return (
    <div>
      <TieuDeNoi quayLai={{ href: "/marketing/quan-tri/viec", nhan: "Điều phối" }} tieuDe={v.tieu_de} phu={<span className="flex flex-wrap items-center gap-2">{v.ma}<NhanTrangThai kieu={TT_VIEC[v.trang_thai]?.kieu}>{TT_VIEC[v.trang_thai]?.ten}</NhanTrangThai>{dangChan && <NhanTrangThai kieu="loi">Bị chặn</NhanTrangThai>}{quaHan(v, bay) && <NhanTrangThai kieu="loi">Quá hạn</NhanTrangThai>}{nt && <NhanTrangThai kieu="tot">Đã ghi KPI</NhanTrangThai>}</span>}>
        {buoc.map((b) => (
          <NutHop key={b.den} kieu={b.den === "can_sua" ? "phu" : "chinh"} nhan={b.nhan} tieuDe={b.nhan} an={{ ...an, den: b.den }} action={chuyenTrangThai} nhanLuu={b.nhan}
            truong={b.den === "can_sua" ? [{ ten: "gop_y", nhan: "Góp ý (bắt buộc)", loai: "nhieu_dong", rong: true, batBuoc: true }] : []}
            xacNhan={b.den === "can_sua" ? undefined : `${b.nhan} việc ${v.ma}?`} />
        ))}
        {duocNt && <NutHop nhan="Nghiệm thu" tieuDe="Nghiệm thu thành phẩm" moTa="Thành phẩm cuối đúng brief. Ghi một lần vào sổ KPI của người làm." an={an} action={nghiemThuViec} nhanLuu="Nghiệm thu" truong={[{ ten: "chat_luong", nhan: "Điểm chất lượng (0–10, không bắt buộc)", loai: "chu" }]} />}
        {duocMoLai && <NutHop kieu="phu" nguy nhan="Mở lại nghiệm thu" tieuDe="Mở lại nghiệm thu" moTa="Ghi dòng đảo vào sổ KPI (không xoá dòng cũ), việc về Đang làm." an={an} action={moLaiNghiemThu} nhanLuu="Mở lại" truong={[{ ten: "ly_do", nhan: "Lý do", loai: "nhieu_dong", rong: true, batBuoc: true }]} />}
      </TieuDeNoi>
      {dangChan && <p role="alert" className="mb-4 rounded-nho bg-loi-nen px-3 py-2.5 text-[14px] text-loi">Bị chặn: {dangChan.ly_do}</p>}
      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <div>
          <Khoi tieuDe="Brief">{v.brief ? <p className="whitespace-pre-wrap break-words text-[14px] text-muc">{v.brief}</p> : <p className="text-[13.5px] text-muc-3">Chưa có brief (bắt buộc khi giao việc).</p>}</Khoi>
          <Khoi tieuDe="Bàn giao theo phiên bản" phu="Mỗi lần nộp là một phiên bản mới; góp ý gắn vào từng phiên bản. Bàn giao không đổi trạng thái, không tính KPI.">
            {!bg?.length && <p className="text-[13.5px] text-muc-3">Chưa có phiên bản nào.</p>}
            <ul className="grid gap-3">
              {(bg ?? []).map((b) => (
                <li key={b.id} className="rounded-nho border border-vien p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[13.5px]"><b>V{b.phien_ban}</b><span className="text-muc-3">{b.nguoi_nop_id ? ten.get(b.nguoi_nop_id) : ""} · {ngayGioVN(b.luc)}</span></div>
                  {b.link && <a href={b.link} target="_blank" rel="noreferrer noopener" className="mt-1 block break-all text-[13.5px] text-nhan-dam hover:underline">{b.link}</a>}
                  {b.ghi_chu && <p className="mt-1 whitespace-pre-wrap text-[13.5px]">{b.ghi_chu}</p>}
                  {(gy ?? []).filter((g) => g.ban_giao_id === b.id).map((g) => <p key={g.id} className={`mt-2 rounded-nho px-2.5 py-1.5 text-[13px] ${g.yeu_cau_sua ? "bg-loi-nen text-loi" : "bg-giay-tram text-muc-2"}`}>{g.yeu_cau_sua ? "Yêu cầu sửa · " : ""}{g.nguoi_id ? ten.get(g.nguoi_id) : ""}: {g.noi_dung}</p>)}
                  {(lq || xemCaPhong(ng)) && <div className="mt-2"><NutHop kieu="chu" nhan="Góp ý" tieuDe={`Góp ý V${b.phien_ban}`} an={{ ...an, ban_giao_id: b.id }} action={gopYPhienBan} truong={[{ ten: "noi_dung", nhan: "Góp ý", loai: "nhieu_dong", rong: true, batBuoc: true }]} /></div>}
                </li>
              ))}
            </ul>
            {lq && !["hoan_thanh", "huy"].includes(v.trang_thai) && <div className="mt-3"><NutHop kieu="phu" nhan="Bàn giao phiên bản mới" tieuDe="Bàn giao phiên bản mới" an={an} action={banGiaoPhienBan} nhanLuu="Bàn giao" truong={[{ ten: "link", nhan: "Link", loai: "chu", rong: true, goiY: "https://..." }, { ten: "ghi_chu", nhan: "Ghi chú", loai: "nhieu_dong", rong: true }]} /></div>}
          </Khoi>
          <Khoi tieuDe="Lịch sử" phu="Đổi trạng thái, hạn, người làm: ai đổi, lúc nào, lý do.">
            <ul className="grid gap-1.5 text-[13px]">
              {(ls ?? []).map((l) => (
                <li key={l.id} className="flex flex-wrap gap-x-2 text-muc-2">
                  <span className="tabular-nums text-muc-3">{ngayGioVN(l.luc)}</span><span>{l.nguoi_id ? ten.get(l.nguoi_id) : ""}</span>
                  {l.tu_trang_thai !== l.den_trang_thai && <span>{l.tu_trang_thai ? `${TT_VIEC[l.tu_trang_thai]?.ten} → ` : "Tạo: "}{TT_VIEC[l.den_trang_thai ?? ""]?.ten}</span>}
                  {l.han_cu !== l.han_moi && l.tu_trang_thai && <span>Hạn {ngayVN(l.han_cu)} → {ngayVN(l.han_moi)}</span>}
                  {l.ly_do && <span className="text-muc-3">· {l.ly_do}</span>}
                </li>
              ))}
            </ul>
          </Khoi>
        </div>
        <div>
          <Khoi tieuDe="Thông tin">
            <dl className="grid gap-2 text-[13.5px]">{moTa.map(([k, x]) => <div key={k} className="flex justify-between gap-3"><dt className="text-muc-3">{k}</dt><dd className="text-right text-muc">{x}</dd></div>)}</dl>
            <div className="mt-3 flex flex-wrap gap-2">
              {giao && !["hoan_thanh", "huy"].includes(v.trang_thai) && (
                <NutHop kieu="phu" nhan="Sửa" tieuDe="Sửa việc" action={luuViec} rong truong={truongViec({ nhanSu, chienDich: (cd ?? []).map((c) => ({ id: c.id, ten: tenChienDich(c.ten) })), hangMuc: hm ?? [], quanTri: laQuanTriPhong(ng) }).filter((t) => t.ten !== "han" || !v.han)}
                  giaTri={{ id, tieu_de: v.tieu_de, loai: v.loai, uu_tien: v.uu_tien, nguoi_lam_id: v.nguoi_lam_id ?? "", nguoi_duyet_id: v.nguoi_duyet_id ?? "", bat_dau: v.bat_dau ?? "", han: v.han ?? "", chien_dich_id: v.chien_dich_id ?? "", hang_muc_id: v.hang_muc_id ?? "",
                    kenh: v.kenh ?? "", dich_vu: v.dich_vu ?? "", do_phuc_tap: v.do_phuc_tap ?? "", so_luong: v.so_luong == null ? "" : String(v.so_luong), don_vi: v.don_vi ?? "", gio_du_kien: v.gio_du_kien == null ? "" : String(v.gio_du_kien), bat_buoc: v.bat_buoc ? "1" : "0", cap_nghiem_thu: v.cap_nghiem_thu, brief: v.brief ?? "" }} />
              )}
              {giao && v.han && !["hoan_thanh", "huy"].includes(v.trang_thai) && <NutHop kieu="phu" nhan="Đổi hạn" tieuDe="Đổi hạn" moTa="Lưu hạn cũ, hạn mới, người đổi và lý do." an={an} action={doiHan} truong={[{ ten: "han", nhan: "Hạn mới", loai: "ngay", batBuoc: true }, { ten: "ly_do", nhan: "Lý do", loai: "nhieu_dong", rong: true, batBuoc: true }]} giaTri={{ han: v.han }} />}
              {lq && v.trang_thai !== "huy" && (dangChan
                ? <NutHop kieu="chu" nhan="Gỡ bị chặn" tieuDe="Gỡ cờ bị chặn?" an={{ ...an, bat: "0" }} action={datChan} nhanLuu="Gỡ" xacNhan="Việc hết vướng, làm tiếp được." />
                : <NutHop kieu="chu" nhan="Báo bị chặn" tieuDe="Báo bị chặn" moTa="Cờ riêng, trạng thái việc giữ nguyên." an={{ ...an, bat: "1" }} action={datChan} nhanLuu="Báo" truong={[{ ten: "ly_do", nhan: "Đang chờ ai / cái gì", loai: "nhieu_dong", rong: true, batBuoc: true }]} />)}
              {giao && !["hoan_thanh", "huy"].includes(v.trang_thai) && <NutHop kieu="chu" nguy nhan="Huỷ việc" tieuDe="Huỷ việc" an={{ ...an, den: "huy" }} action={chuyenTrangThai} nhanLuu="Huỷ việc" truong={[{ ten: "ly_do", nhan: "Lý do huỷ", loai: "nhieu_dong", rong: true, batBuoc: true }]} />}
            </div>
          </Khoi>
          <Khoi tieuDe="Phụ thuộc" phu="Việc này chỉ bắt đầu khi các việc dưới đã Duyệt / nghiệm thu.">
            {!truoc?.length && <p className="text-[13.5px] text-muc-3">Không có.</p>}
            <ul className="grid gap-1 text-[13.5px]">{(truoc ?? []).map((t) => <li key={t.id}><Link className="text-nhan-dam hover:underline" href={`/marketing/quan-tri/viec/${t.id}`}>{t.ma} · {t.tieu_de}</Link> <span className="text-muc-3">({TT_VIEC[t.trang_thai]?.ten})</span></li>)}</ul>
            {giao && <div className="mt-2"><NutHop kieu="chu" nhan="Thêm phụ thuộc" tieuDe="Thêm việc phải xong trước" an={an} action={themPhuThuoc} truong={[{ ten: "can_truoc_id", nhan: "Mã việc (dán id việc)", loai: "chu", batBuoc: true, ghiChu: "Mở việc kia, chép phần cuối đường dẫn." }]} /></div>}
          </Khoi>
          {nt && <Khoi tieuDe="Sổ KPI"><p className="text-[13.5px]">Đã ghi tháng {nt.thang.slice(5, 7)}/{nt.thang.slice(0, 4)} · {nt.so_luong} sp · {nt.dung_han == null ? "không có hạn" : nt.dung_han ? "đúng hạn" : "trễ hạn"}{nt.chat_luong != null && ` · chất lượng ${nt.chat_luong}`}</p></Khoi>}
        </div>
      </div>
    </div>
  );
}
