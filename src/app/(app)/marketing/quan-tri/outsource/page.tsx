import { randomUUID } from "node:crypto";
import { yeuCauQuyen } from "@/lib/auth";
import { sb } from "@/lib/db";
import { homNayHCM, ngayVN, tienVN } from "@/lib/dinh-dang";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { NutHop } from "@/components/ui/BieuMau";
import { tenChienDich } from "@/lib/ten-chien-dich";
import { KQ_BAN_GIAO, TT_DOI_TAC, TT_HOP_DONG, TT_THANH_TOAN, anTien, congNo, duocNhapBanGiao, laQuanTriPhong, tongHangMuc } from "@/lib/mkt-quan-tri";
import { nguoiThaoTac, nhanSuMkt, tenNguoi, thieuBang, xemTienMkt } from "@/lib/mkt-quan-tri-db";
import { deNghiThanhToan, doiThanhToan, ghiBanGiaoOs, luuDoiTac, luuHopDong, nghiemThuBanGiaoOs, themHangMucOs } from "./actions";
import { ChuaBat, Khoi } from "../ui";

export const metadata = { title: "Outsource · Marketing" };
type HopDong = { id: string; ma: string; doi_tac_id: string; ten: string; bat_dau: string | null; ket_thuc: string | null; gia_tri: number | null; dieu_khoan: string | null; link_file: string | null; phu_trach_id: string | null; chien_dich_id: string | null; trang_thai: string };

/** Outsource (đặc tả 8): đối tác → hợp đồng → hạng mục cam kết → bàn giao / nghiệm thu từng phần; thanh toán riêng (không tự coi nghiệm thu là đã trả). */
export default async function TrangOutsource() {
  const nd = await yeuCauQuyen("mkt.xem");
  const ng = await nguoiThaoTac(nd), db = sb(), qt = laQuanTriPhong(ng), xemTien = xemTienMkt(nd, ng);
  const [{ data: dt, error }, { data: hd }, { data: hm }, { data: bg }, { data: tt }, nhanSu, { data: cd }] = await Promise.all([
    db.from("mkt_os_doi_tac").select("id, ten, lien_he, loai_dich_vu, quan_ly_id, trang_thai").order("ten").limit(500),
    db.from("mkt_os_hop_dong").select("id, ma, doi_tac_id, ten, bat_dau, ket_thuc, gia_tri, dieu_khoan, link_file, phu_trach_id, chien_dich_id, trang_thai").order("tao_luc", { ascending: false }).limit(500),
    db.from("mkt_os_hang_muc").select("id, hop_dong_id, loai, don_vi, so_luong_cam_ket, don_gia, han").limit(2000),
    db.from("mkt_os_ban_giao").select("id, hang_muc_id, phien_ban, so_luong, link, ngay_giao, ket_qua, so_luong_nghiem_thu, gop_y").order("phien_ban").limit(5000),
    db.from("mkt_os_thanh_toan").select("id, ma, hop_dong_id, so_tien, ngay, trang_thai, de_nghi_boi").order("ngay").limit(5000),
    nhanSuMkt(), db.from("chien_dich").select("id, ten").order("tao_luc", { ascending: false }).limit(300),
  ]);
  const coBang = !thieuBang(error);
  const ten = await tenNguoi([...(dt ?? []).map((d) => d.quan_ly_id), ...(hd ?? []).map((h) => h.phu_trach_id)]);
  const tenDt = new Map((dt ?? []).map((d) => [d.id, d.ten]));
  const lcNs = [{ gia_tri: "", nhan: "—" }, ...nhanSu.map((n) => ({ gia_tri: n.id, nhan: n.ho_ten }))];
  // Người không phải quản trị / phụ trách chỉ thấy hợp đồng mình phụ trách (đặc tả 8: phạm vi theo quyền).
  const hopDong = ((hd ?? []) as HopDong[]).filter((h) => qt || ng.duyet || h.phu_trach_id === nd.nhanVienId).map((h) => anTien(h, xemTien));
  const hom = homNayHCM();
  return (
    <div>
      <TieuDeNoi quayLai={{ href: "/marketing/quan-tri", nhan: "Tổng quan" }} tieuDe="Outsource" phu="Nhân sự nội bộ nhập hộ bàn giao của đối tác. Còn thiếu = cam kết − nghiệm thu, tính riêng từng hạng mục. Thanh toán ở đây không ghi sang sổ quỹ / kế toán.">
        {coBang && qt && <NutHop nhan="Thêm đối tác" tieuDe="Thêm đối tác outsource" action={luuDoiTac} truong={[{ ten: "ten", nhan: "Tên", loai: "chu", batBuoc: true, rong: true }, { ten: "lien_he", nhan: "Liên hệ", loai: "chu" }, { ten: "loai_dich_vu", nhan: "Loại dịch vụ", loai: "chu" }, { ten: "quan_ly_id", nhan: "Quản lý nội bộ", loai: "chon", luaChon: lcNs }]} />}
        {coBang && qt && !!dt?.length && <NutHop kieu="phu" nhan="Thêm hợp đồng" tieuDe="Thêm hợp đồng" action={luuHopDong} rong giaTri={{ trang_thai: "hieu_luc" }} truong={[
          { ten: "ten", nhan: "Tên hợp đồng", loai: "chu", batBuoc: true, rong: true }, { ten: "doi_tac_id", nhan: "Đối tác", loai: "chon", batBuoc: true, luaChon: (dt ?? []).map((d) => ({ gia_tri: d.id, nhan: d.ten })) },
          { ten: "bat_dau", nhan: "Bắt đầu", loai: "ngay" }, { ten: "ket_thuc", nhan: "Kết thúc", loai: "ngay" }, { ten: "gia_tri", nhan: "Giá trị", loai: "tien" },
          { ten: "phu_trach_id", nhan: "Người phụ trách (nhập hộ)", loai: "chon", luaChon: lcNs }, { ten: "chien_dich_id", nhan: "Chiến dịch", loai: "chon", luaChon: [{ gia_tri: "", nhan: "—" }, ...(cd ?? []).map((c) => ({ gia_tri: c.id, nhan: tenChienDich(c.ten) }))] },
          { ten: "link_file", nhan: "Link file báo giá / hợp đồng", loai: "chu", rong: true }, { ten: "dieu_khoan", nhan: "Điều khoản / lịch thanh toán", loai: "nhieu_dong", rong: true },
        ]} />}
      </TieuDeNoi>
      {!coBang && <ChuaBat chu="Chưa có dữ liệu, chờ bật phân hệ: bảng outsource chưa có trên cơ sở dữ liệu (chờ Sếp duyệt chạy migration 0486)." />}
      {coBang && (
        <Khoi tieuDe={`Đối tác (${dt?.length ?? 0})`}>
          {!dt?.length ? <p className="text-[13.5px] text-muc-3">Chưa có đối tác.</p> : (
            <ul className="grid gap-1.5 text-[13.5px]">{(dt ?? []).map((d) => <li key={d.id} className="flex flex-wrap gap-x-3"><b>{d.ten}</b><span className="text-muc-3">{d.loai_dich_vu}</span><span className="text-muc-3">{d.quan_ly_id ? `QL: ${ten.get(d.quan_ly_id)}` : ""}</span><NhanTrangThai kieu={d.trang_thai === "hoat_dong" ? "tot" : "tram"}>{TT_DOI_TAC[d.trang_thai as keyof typeof TT_DOI_TAC]}</NhanTrangThai></li>)}</ul>
          )}
        </Khoi>
      )}
      {hopDong.map((h) => {
        const hms = (hm ?? []).filter((x) => x.hop_dong_id === h.id), tts = (tt ?? []).filter((x) => x.hop_dong_id === h.id);
        const no = congNo(h.gia_tri, tts.map((x) => ({ so_tien: Number(x.so_tien), trang_thai: x.trang_thai })));
        return (
          <Khoi key={h.id} tieuDe={`${h.ma} · ${h.ten}`} phu={<>{tenDt.get(h.doi_tac_id)} · {TT_HOP_DONG[h.trang_thai as keyof typeof TT_HOP_DONG]} · {ngayVN(h.bat_dau)} – {ngayVN(h.ket_thuc)}{h.phu_trach_id && ` · phụ trách ${ten.get(h.phu_trach_id)}`}{xemTien && h.gia_tri != null && ` · giá trị ${tienVN(h.gia_tri)} · đã trả ${tienVN(no.daTra)} · còn nợ ${tienVN(no.conNo)}`}</>}>
            <table className="w-full min-w-[560px] text-[13px]">
              <thead><tr className="border-b border-vien text-left text-muc-3"><th className="py-1.5">Hạng mục</th><th className="text-right">Cam kết</th><th className="text-right">Đã giao</th><th className="text-right">Nghiệm thu</th><th className="text-right">Còn thiếu</th>{xemTien && <th className="text-right">Đơn giá</th>}<th /></tr></thead>
              <tbody>
                {hms.map((x) => {
                  const bgs = (bg ?? []).filter((b) => b.hang_muc_id === x.id), t = tongHangMuc(Number(x.so_luong_cam_ket), bgs.map((b) => ({ so_luong: Number(b.so_luong), so_luong_nghiem_thu: b.so_luong_nghiem_thu == null ? null : Number(b.so_luong_nghiem_thu), ket_qua: b.ket_qua })));
                  return (
                    <tr key={x.id} className="border-b border-vien align-top last:border-0">
                      <td className="py-1.5">{x.loai} ({x.don_vi}){x.han && <span className="block text-muc-3">hạn {ngayVN(x.han)}</span>}
                        {bgs.map((b) => (
                          <span key={b.id} className="mt-1 flex flex-wrap items-center gap-1.5 text-[12.5px] text-muc-2">V{b.phien_ban} · {b.so_luong} · {ngayVN(b.ngay_giao)} · {KQ_BAN_GIAO[b.ket_qua as keyof typeof KQ_BAN_GIAO]}{b.so_luong_nghiem_thu != null && b.ket_qua !== "cho" && ` (${b.so_luong_nghiem_thu})`}
                            {qt && b.ket_qua === "cho" && <NutHop kieu="chu" nhan="Nghiệm thu" tieuDe={`Nghiệm thu V${b.phien_ban}`} an={{ id: b.id }} action={nghiemThuBanGiaoOs} truong={[{ ten: "ket_qua", nhan: "Kết quả", loai: "chon", luaChon: Object.entries(KQ_BAN_GIAO).filter(([k]) => k !== "cho").map(([gia_tri, nhan]) => ({ gia_tri, nhan })) }, { ten: "so_luong_nghiem_thu", nhan: "Số lượng đạt (đạt một phần)", loai: "chu" }, { ten: "gop_y", nhan: "Góp ý", loai: "nhieu_dong", rong: true }]} giaTri={{ ket_qua: "dat" }} />}
                          </span>
                        ))}
                      </td>
                      <td className="text-right tabular-nums">{Number(x.so_luong_cam_ket)}</td><td className="text-right tabular-nums">{t.daGiao}</td><td className="text-right tabular-nums">{t.daNghiemThu}</td>
                      <td className={`text-right tabular-nums ${t.conThieu > 0 ? "text-loi" : ""}`}>{t.conThieu}</td>{xemTien && <td className="text-right tabular-nums">{x.don_gia == null ? "—" : tienVN(x.don_gia)}</td>}
                      <td className="text-right">{duocNhapBanGiao(h, ng) && h.trang_thai === "hieu_luc" && <NutHop kieu="chu" nhan="Ghi bàn giao" tieuDe="Ghi bàn giao (nhập hộ)" an={{ hang_muc_id: x.id }} action={ghiBanGiaoOs} giaTri={{ ngay_giao: hom }} truong={[{ ten: "so_luong", nhan: "Số lượng", loai: "chu", batBuoc: true }, { ten: "ngay_giao", nhan: "Ngày giao", loai: "ngay", batBuoc: true }, { ten: "link", nhan: "Link", loai: "chu", rong: true }, { ten: "ghi_chu", nhan: "Ghi chú", loai: "nhieu_dong", rong: true }]} />}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!hms.length && <p className="text-[13.5px] text-muc-3">Chưa có hạng mục cam kết.</p>}
            {xemTien && !!tts.length && (
              <ul className="mt-3 grid gap-1 text-[13px]">{tts.map((x) => (
                <li key={x.id} className="flex flex-wrap items-center gap-2">{ngayVN(x.ngay)} · {tienVN(x.so_tien)} · <NhanTrangThai kieu={x.trang_thai === "da_tra" ? "tot" : x.trang_thai === "huy" ? "tram" : "cho"}>{TT_THANH_TOAN[x.trang_thai as keyof typeof TT_THANH_TOAN]}</NhanTrangThai>
                  {qt && x.trang_thai === "de_nghi" && x.de_nghi_boi !== nd.nhanVienId && <NutHop kieu="chu" nhan="Duyệt" tieuDe="Duyệt thanh toán?" an={{ id: x.id, den: "da_duyet" }} action={doiThanhToan} xacNhan={`Duyệt ${tienVN(x.so_tien)}?`} />}
                  {qt && x.trang_thai === "da_duyet" && <NutHop kieu="chu" nhan="Đã trả" tieuDe="Ghi đã trả?" an={{ id: x.id, den: "da_tra" }} action={doiThanhToan} xacNhan="Chỉ đánh dấu ở đây, không ghi sổ quỹ." />}
                  {qt && ["de_nghi", "da_duyet"].includes(x.trang_thai) && <NutHop kieu="chu" nguy nhan="Huỷ" tieuDe="Huỷ đề nghị?" an={{ id: x.id, den: "huy" }} action={doiThanhToan} xacNhan="Huỷ đề nghị thanh toán này?" />}
                </li>
              ))}</ul>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {qt && <NutHop kieu="chu" nhan="Thêm hạng mục" tieuDe="Thêm hạng mục cam kết" an={{ hop_dong_id: h.id }} action={themHangMucOs} truong={[{ ten: "loai", nhan: "Loại", loai: "chu", batBuoc: true, goiY: "Video ngắn, Ảnh…" }, { ten: "don_vi", nhan: "Đơn vị", loai: "chu", batBuoc: true }, { ten: "so_luong_cam_ket", nhan: "Số lượng cam kết", loai: "chu", batBuoc: true }, ...(xemTien ? [{ ten: "don_gia", nhan: "Đơn giá", loai: "tien" as const }] : []), { ten: "han", nhan: "Hạn", loai: "ngay" }]} />}
              {xemTien && (qt || ng.sua) && <NutHop kieu="chu" nhan="Đề nghị thanh toán" tieuDe="Đề nghị thanh toán" an={{ hop_dong_id: h.id, ma: `TT-${randomUUID()}` }} action={deNghiThanhToan} giaTri={{ ngay: hom }} truong={[{ ten: "so_tien", nhan: "Số tiền", loai: "tien", batBuoc: true }, { ten: "ngay", nhan: "Ngày", loai: "ngay", batBuoc: true }, { ten: "chung_tu", nhan: "Chứng từ (link / số)", loai: "chu", rong: true }]} />}
            </div>
          </Khoi>
        );
      })}
      {coBang && !hopDong.length && <p className="text-[13.5px] text-muc-3">Chưa có hợp đồng outsource{qt ? "" : " bạn phụ trách"}.</p>}
    </div>
  );
}
