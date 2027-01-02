import Link from "next/link";
import { randomUUID } from "node:crypto";
import { yeuCauQuyen } from "@/lib/auth";
import { sb } from "@/lib/db";
import { homNayHCM, ngayGioVN } from "@/lib/dinh-dang";
import { tenChienDich } from "@/lib/ten-chien-dich";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { NutHop, type Truong } from "@/components/ui/BieuMau";
import { LOAI_VIEC, TT_SOP, VAI_TRO_SOP, chuBuocSop, laQuanTriPhong, xemCaPhong, type BuocSop } from "@/lib/mkt-quan-tri";
import { nguoiThaoTac, nhanSuMkt, tenNguoi, thieuBang } from "@/lib/mkt-quan-tri-db";
import { chuyenSop, phienBanMoi, suaBuoc, suaSop, taoSop, taoViecTuSop } from "./actions";
import { ChuaBat, Khoi } from "../ui";

export const metadata = { title: "Quy trình & SOP · Marketing" };
type Sop = { id: string; ma: string; ten: string; mo_ta: string | null; loai_viec: string | null; nguoi_duyet_id: string | null; trang_thai: string; tao_boi: string | null };
type PhienBan = { id: string; sop_id: string; phien_ban: number; buoc: BuocSop[]; ghi_chu: string | null; trang_thai: string; tao_boi: string | null; tao_luc: string; duyet_boi: string | null; duyet_luc: string | null; ly_do_cuoi: string | null };
const GOI_Y_BUOC = "Mỗi dòng một bước: Tên bước | vai trò (content, design, editor, quan_ly, khac) | SLA giờ | checklist cách nhau dấu ;\nVí dụ: Viết bài | content | 8 | Đúng brief; Có CTA; Có tên + địa chỉ phòng khám";

/** Quy trình & SOP (đặc tả 11): mẫu quy trình có phiên bản (vai trò, bước, SLA, checklist, người duyệt). Chỉ bản đã duyệt mới tạo việc; việc tạo ra lưu phiên bản áp dụng. */
export default async function TrangSop() {
  const nd = await yeuCauQuyen("mkt.xem");
  const ng = await nguoiThaoTac(nd), qt = laQuanTriPhong(ng), db = sb();
  const [{ data: s, error }, { data: p }, { data: ad }, nhanSu, { data: cd }] = await Promise.all([
    db.from("mkt_sop").select("id, ma, ten, mo_ta, loai_viec, nguoi_duyet_id, trang_thai, tao_boi").order("ma").limit(500),
    db.from("mkt_sop_phien_ban").select("id, sop_id, phien_ban, buoc, ghi_chu, trang_thai, tao_boi, tao_luc, duyet_boi, duyet_luc, ly_do_cuoi").order("phien_ban", { ascending: false }).limit(3000),
    db.from("mkt_sop_ap_dung").select("phien_ban_id, viec_goc_id, luc").order("luc", { ascending: false }).limit(3000),
    nhanSuMkt(), db.from("chien_dich").select("id, ten").order("tao_luc", { ascending: false }).limit(300),
  ]);
  const coBang = !thieuBang(error);
  const sop = (s ?? []) as Sop[], pbs = (p ?? []) as PhienBan[], apDung = ad ?? [];
  const { data: vg } = apDung.length ? await db.from("mkt_viec").select("id, ma, tieu_de").in("id", apDung.slice(0, 300).map((a) => a.viec_goc_id)) : { data: [] };
  const viecGoc = new Map((vg ?? []).map((v) => [v.id, v]));
  const ten = await tenNguoi([...sop.flatMap((x) => [x.nguoi_duyet_id, x.tao_boi]), ...pbs.flatMap((x) => [x.tao_boi, x.duyet_boi])]);
  const lcNs = (rong: string) => [{ gia_tri: "", nhan: rong }, ...nhanSu.map((n) => ({ gia_tri: n.id, nhan: n.ho_ten }))];
  const lcLoai = [{ gia_tri: "", nhan: "—" }, ...Object.entries(LOAI_VIEC).map(([gia_tri, nhan]) => ({ gia_tri, nhan }))];
  const truongSop: Truong[] = [
    { ten: "ten", nhan: "Tên quy trình", loai: "chu", batBuoc: true, rong: true }, { ten: "loai_viec", nhan: "Loại việc (việc gốc)", loai: "chon", luaChon: lcLoai },
    { ten: "nguoi_duyet_id", nhan: "Người duyệt việc tạo từ SOP", loai: "chon", luaChon: lcNs("Theo quyền duyệt MKT") }, { ten: "mo_ta", nhan: "Mô tả", loai: "nhieu_dong", rong: true },
  ];
  const truongBuoc: Truong[] = [{ ten: "buoc", nhan: "Các bước", loai: "nhieu_dong", batBuoc: true, rong: true, ghiChu: GOI_Y_BUOC }, { ten: "ghi_chu", nhan: "Ghi chú phiên bản", loai: "chu", rong: true }];
  return (
    <div>
      <TieuDeNoi quayLai={{ href: "/marketing/quan-tri", nhan: "Tổng quan" }} tieuDe="Quy trình & SOP" phu="Mẫu quy trình có phiên bản. Bản đã duyệt mới dùng để tạo việc: việc gốc + việc từng bước (bước sau chờ bước trước Duyệt), lưu lại phiên bản áp dụng. Đổi bước = tạo phiên bản mới.">
        {coBang && ng.sua && <NutHop nhan="Thêm SOP" tieuDe="Thêm quy trình" action={taoSop} rong truong={[...truongSop, ...truongBuoc]} />}
      </TieuDeNoi>
      {!coBang && <ChuaBat chu="Chưa có dữ liệu, chờ bật phân hệ: bảng SOP chưa có trên cơ sở dữ liệu (chờ Sếp duyệt chạy migration 0489)." />}
      {coBang && !sop.length && <p className="text-[13.5px] text-muc-3">Chưa có quy trình nào.</p>}
      {sop.map((x) => {
        const ds = pbs.filter((b) => b.sop_id === x.id), hl = ds.find((b) => b.trang_thai === "hieu_luc"), soan = ds.find((b) => ["nhap", "cho_duyet"].includes(b.trang_thai));
        const moi = ds[0], daApDung = apDung.filter((a) => ds.some((b) => b.id === a.phien_ban_id));
        return (
          <Khoi key={x.id} tieuDe={`${x.ma} · ${x.ten}`} phu={<>{x.loai_viec && `${LOAI_VIEC[x.loai_viec as keyof typeof LOAI_VIEC]} · `}{x.nguoi_duyet_id ? `Người duyệt: ${ten.get(x.nguoi_duyet_id) ?? ""}` : "Người duyệt theo quyền duyệt MKT"}{x.trang_thai === "ngung" && " · ĐÃ NGỪNG"}{x.mo_ta && <span className="block">{x.mo_ta}</span>}</>}>
            <div className="mb-3 flex flex-wrap gap-2">
              {(qt || x.tao_boi === nd.nhanVienId) && <NutHop kieu="chu" nhan="Sửa thông tin" tieuDe={`Sửa ${x.ma}`} an={{ id: x.id }} action={suaSop} rong truong={[...truongSop, { ten: "trang_thai", nhan: "Trạng thái", loai: "chon", luaChon: [{ gia_tri: "dang_dung", nhan: "Đang dùng" }, { gia_tri: "ngung", nhan: "Ngừng" }] }]} giaTri={{ ten: x.ten, loai_viec: x.loai_viec ?? "", nguoi_duyet_id: x.nguoi_duyet_id ?? "", mo_ta: x.mo_ta ?? "", trang_thai: x.trang_thai }} />}
              {ng.sua && !soan && moi && <NutHop kieu="chu" nhan="Phiên bản mới" tieuDe={`Phiên bản mới cho ${x.ma}?`} an={{ id: moi.id }} action={phienBanMoi} xacNhan={`Chép bước từ V${moi.phien_ban} sang bản nháp V${moi.phien_ban + 1}.`} />}
              {ng.sua && hl && x.trang_thai === "dang_dung" && (
                <NutHop kieu="phu" nhan={`Tạo việc từ V${hl.phien_ban}`} tieuDe={`Tạo việc theo ${x.ma} V${hl.phien_ban}`} an={{ id: hl.id, khoa: randomUUID() }} action={taoViecTuSop} rong giaTri={{ bat_dau: homNayHCM() }}
                  truong={[
                    { ten: "tieu_de", nhan: "Tiêu đề việc", loai: "chu", batBuoc: true, rong: true }, { ten: "bat_dau", nhan: "Ngày bắt đầu", loai: "ngay", batBuoc: true, ghiChu: "Hạn từng bước = bắt đầu + SLA cộng dồn theo ngày làm việc (8 giờ = 1 ngày; bỏ T7, CN, ngày nghỉ lễ)." },
                    { ten: "nguoi_content", nhan: "Người làm bước Content", loai: "chon", luaChon: lcNs("Chưa giao") }, { ten: "nguoi_design", nhan: "Người làm bước Designer", loai: "chon", luaChon: lcNs("Chưa giao") },
                    { ten: "nguoi_editor", nhan: "Người làm bước Editor", loai: "chon", luaChon: lcNs("Chưa giao") },
                    { ten: "chien_dich_id", nhan: "Chiến dịch", loai: "chon", luaChon: [{ gia_tri: "", nhan: "—" }, ...(cd ?? []).map((c) => ({ gia_tri: c.id, nhan: tenChienDich(c.ten) }))] },
                    { ten: "brief", nhan: "Brief chung", loai: "nhieu_dong", rong: true },
                  ]} />
              )}
            </div>
            <ul className="grid gap-3">
              {ds.map((b) => {
                const minh = b.tao_boi === nd.nhanVienId;
                return (
                  <li key={b.id} className="rounded-nho border border-vien p-3 text-[13px]">
                    <div className="flex flex-wrap items-center gap-2">
                      <b>V{b.phien_ban}</b><NhanTrangThai kieu={TT_SOP[b.trang_thai]?.kieu}>{TT_SOP[b.trang_thai]?.ten ?? b.trang_thai}</NhanTrangThai>
                      <span className="text-muc-3">soạn: {ten.get(b.tao_boi ?? "") ?? "—"} · {ngayGioVN(b.tao_luc)}{b.duyet_boi && ` · duyệt: ${ten.get(b.duyet_boi) ?? ""} ${ngayGioVN(b.duyet_luc)}`}</span>
                      {b.ghi_chu && <span className="text-muc-2">· {b.ghi_chu}</span>}
                      {b.ly_do_cuoi && <span className="text-canh-bao">· Trả về: {b.ly_do_cuoi}</span>}
                      <span className="ml-auto flex flex-wrap gap-1.5">
                        {b.trang_thai === "nhap" && ng.sua && (qt || minh) && <NutHop kieu="chu" nhan="Sửa bước" tieuDe={`Sửa bước V${b.phien_ban}`} an={{ id: b.id }} action={suaBuoc} rong truong={truongBuoc} giaTri={{ buoc: chuBuocSop(b.buoc), ghi_chu: b.ghi_chu ?? "" }} />}
                        {b.trang_thai === "nhap" && (qt || minh) && <NutHop kieu="chu" nhan="Gửi duyệt" tieuDe={`Gửi duyệt V${b.phien_ban}?`} an={{ id: b.id, den: "cho_duyet" }} action={chuyenSop} xacNhan="Gửi rồi thì nội dung bước khoá lại." />}
                        {b.trang_thai === "cho_duyet" && qt && !minh && <NutHop kieu="chu" nhan="Duyệt" tieuDe={`Duyệt V${b.phien_ban}?`} an={{ id: b.id, den: "hieu_luc" }} action={chuyenSop} xacNhan={hl ? `V${hl.phien_ban} đang hiệu lực sẽ chuyển sang Đã thay thế.` : "Bản này thành bản hiệu lực."} />}
                        {b.trang_thai === "cho_duyet" && qt && <NutHop kieu="chu" nhan="Trả về" tieuDe={`Trả V${b.phien_ban} về nháp`} an={{ id: b.id, den: "nhap" }} action={chuyenSop} truong={[{ ten: "ly_do", nhan: "Cần sửa gì", loai: "nhieu_dong", batBuoc: true, rong: true }]} />}
                      </span>
                    </div>
                    <ol className="mt-2 grid gap-1 pl-5" style={{ listStyle: "decimal" }}>
                      {b.buoc.map((st, i) => (
                        <li key={i}><b className="font-medium">{st.ten}</b> <span className="text-muc-3">· {VAI_TRO_SOP[st.vai_tro] ?? st.vai_tro}{st.sla_gio ? ` · SLA ${st.sla_gio} giờ` : ""}</span>
                          {!!st.checklist.length && <span className="block text-muc-2">☐ {st.checklist.join(" · ☐ ")}</span>}</li>
                      ))}
                    </ol>
                  </li>
                );
              })}
            </ul>
            {xemCaPhong(ng) && !!daApDung.length && (
              <p className="mt-3 text-[12.5px] text-muc-3">Việc đã tạo từ SOP: {daApDung.slice(0, 10).map((a, i) => { const v = viecGoc.get(a.viec_goc_id), b = ds.find((y) => y.id === a.phien_ban_id); return <span key={a.viec_goc_id}>{i > 0 && " · "}<Link className="text-nhan-dam hover:underline" href={`/marketing/quan-tri/viec/${a.viec_goc_id}`}>{v ? `${v.ma} ${v.tieu_de}` : "việc"}</Link> (V{b?.phien_ban})</span>; })}{daApDung.length > 10 && ` · và ${daApDung.length - 10} việc khác`}</p>
            )}
          </Khoi>
        );
      })}
    </div>
  );
}
