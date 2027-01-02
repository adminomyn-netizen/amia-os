import Link from "next/link";
import { yeuCauQuyen } from "@/lib/auth";
import { coQuyen } from "@/lib/quyen";
import { sb } from "@/lib/db";
import { ngayVN, tienVN } from "@/lib/dinh-dang";
import { MUC_TIEU, TT_CHIEN_DICH } from "@/lib/marketing";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { Bang } from "@/components/ui/Table";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { NutHop, type Truong } from "@/components/ui/BieuMau";
import { doiTrangThaiChienDich, luuChienDich } from "../actions";
import { tenChienDich } from "@/lib/ten-chien-dich";
import { canhBaoChienDich, tienDoChienDich } from "@/lib/mkt-quan-tri";
import { coCotChienDichMoi, thieuBang } from "@/lib/mkt-quan-tri-db";
import { ThanhTienDo } from "../quan-tri/ui";

const BUOC: Record<string, { nhan: string; dich: string; duyet?: boolean }[]> = {
  nhap: [{ nhan: "Gửi duyệt", dich: "cho_duyet" }],
  cho_duyet: [{ nhan: "Duyệt", dich: "da_duyet", duyet: true }, { nhan: "Trả về nháp", dich: "nhap", duyet: true }],
  da_duyet: [{ nhan: "Bắt đầu chạy", dich: "dang_chay" }, { nhan: "Kết thúc", dich: "ket_thuc" }],
  dang_chay: [{ nhan: "Tạm dừng", dich: "tam_dung" }, { nhan: "Kết thúc", dich: "ket_thuc" }],
  tam_dung: [{ nhan: "Chạy lại", dich: "dang_chay" }, { nhan: "Kết thúc", dich: "ket_thuc" }],
};

export default async function TrangChienDich() {
  const nd = await yeuCauQuyen("mkt.xem");
  const sua = coQuyen(nd, "mkt.sua"), duyet = coQuyen(nd, "mkt.duyet");
  const db = sb();
  const [{ data: ds }, { data: nguon }, { data: nv }, { data: cn }, { data: cp }] = await Promise.all([
    db.from("chien_dich").select("*").order("tao_luc", { ascending: false }).limit(200), db.from("nguon_lead").select("id, ten").eq("hoat_dong", true).order("thu_tu"),
    db.from("nhan_vien").select("id, ho_ten").eq("hoat_dong", true).order("ho_ten"), db.from("chi_nhanh").select("id, ten").eq("hoat_dong", true).order("thu_tu"), db.from("chi_phi_qc_ngay").select("chien_dich_id, chi_phi"),
  ]);
  // Quản trị (0486): hạng mục + việc để tính tiến độ / cảnh báo. Chưa chạy 0486 ⇒ tiến độ N/A, danh sách chiến dịch vẫn như cũ.
  const [hmKq, vKq, coCot] = await Promise.all([db.from("mkt_cd_hang_muc").select("id, chien_dich_id, trong_so").limit(5000), db.from("mkt_viec").select("id, chien_dich_id, hang_muc_id, trang_thai, viec_cha_id, bat_buoc").not("chien_dich_id", "is", null).limit(10000), coCotChienDichMoi()]);
  const coBang = !thieuBang(hmKq.error) && !thieuBang(vKq.error);
  const hmDs = hmKq.data ?? [], vDs = vKq.data ?? [];
  const daChi = new Map<string, number>();
  for (const c of cp ?? []) daChi.set(c.chien_dich_id, (daChi.get(c.chien_dich_id) ?? 0) + Number(c.chi_phi));
  const tenNv = new Map((nv ?? []).map((n) => [n.id, n.ho_ten]));
  const truong: Truong[] = [
    { ten: "ten", nhan: "Tên chiến dịch", loai: "chu", batBuoc: true, rong: true },
    { ten: "muc_tieu", nhan: "Mục tiêu (chỉ chọn một)", loai: "chon", batBuoc: true, luaChon: Object.entries(MUC_TIEU).map(([gia_tri, nhan]) => ({ gia_tri, nhan })) },
    { ten: "kenh", nhan: "Kênh", loai: "chu", goiY: "Facebook, TikTok, Zalo…" },
    { ten: "nguon_id", nhan: "Nguồn lead", loai: "chon", luaChon: [{ gia_tri: "", nhan: "—" }, ...(nguon ?? []).map((n) => ({ gia_tri: n.id, nhan: n.ten }))] },
    { ten: "chi_nhanh_id", nhan: "Chi nhánh", loai: "chon", luaChon: [{ gia_tri: "", nhan: "Tất cả" }, ...(cn ?? []).map((n) => ({ gia_tri: n.id, nhan: n.ten }))] },
    { ten: "ngan_sach", nhan: "Ngân sách", loai: "tien" }, { ten: "bat_dau", nhan: "Bắt đầu", loai: "ngay" }, { ten: "ket_thuc", nhan: "Kết thúc", loai: "ngay" },
    { ten: "owner_id", nhan: "Người phụ trách", loai: "chon", luaChon: (nv ?? []).map((n) => ({ gia_tri: n.id, nhan: n.ho_ten })) },
    ...(coCot ? [
      { ten: "insight", nhan: "Insight", loai: "nhieu_dong" as const, rong: true }, { ten: "doi_tuong", nhan: "Đối tượng", loai: "chu" as const, rong: true },
      { ten: "thong_diep", nhan: "Thông điệp", loai: "chu" as const, rong: true }, { ten: "key_visual", nhan: "Key visual (link)", loai: "chu" as const, rong: true },
      { ten: "kpi_mo_ta", nhan: "KPI", loai: "chu" as const, goiY: "Ví dụ: số lead, lượt đặt lịch" }, { ten: "kpi_muc_tieu", nhan: "KPI mục tiêu", loai: "chu" as const }, { ten: "kpi_don_vi", nhan: "Đơn vị KPI", loai: "chu" as const },
    ] : []),
    { ten: "ghi_chu", nhan: "Ghi chú", loai: "nhieu_dong", rong: true },
  ];
  type CdMoi = { insight?: string | null; doi_tuong?: string | null; thong_diep?: string | null; key_visual?: string | null; kpi_mo_ta?: string | null; kpi_muc_tieu?: number | null; kpi_don_vi?: string | null };
  const moiCua = (r: object) => r as CdMoi;
  const giaTriMoi = (r: object) => { const m = moiCua(r); return coCot ? { insight: m.insight ?? "", doi_tuong: m.doi_tuong ?? "", thong_diep: m.thong_diep ?? "", key_visual: m.key_visual ?? "", kpi_mo_ta: m.kpi_mo_ta ?? "", kpi_muc_tieu: m.kpi_muc_tieu == null ? "" : String(m.kpi_muc_tieu), kpi_don_vi: m.kpi_don_vi ?? "" } : {}; };
  return (
    <div>
      <TieuDeNoi quayLai={{ href: "/marketing", nhan: "Marketing" }} tieuDe="Chiến dịch" phu="Mỗi chiến dịch chỉ một mục tiêu: Branding, Slogan, Khuyến mãi hoặc Thông điệp. Cần người có quyền duyệt trước khi chạy.">
        {sua && <NutHop nhan="Tạo chiến dịch" tieuDe="Tạo chiến dịch" truong={truong} action={luuChienDich} giaTri={{ muc_tieu: "thong_diep", nguon_id: "", chi_nhanh_id: "", owner_id: nd.nhanVienId }} rong />}
      </TieuDeNoi>
      <Bang noi duLieu={ds ?? []} khoa={(r) => r.id} trong="Chưa có chiến dịch."
        cot={[
          { nhan: "Chiến dịch", chinh: true, hienThi: (r) => <div className="font-medium"><Link href={`/marketing/chien-dich/${r.id}`} className="text-nhan-dam hover:underline">{tenChienDich(r.ten)}</Link><div className="text-[12.5px] text-muc-3">{MUC_TIEU[r.muc_tieu]}{r.kenh && ` · ${r.kenh}`}</div></div> },
          { nhan: "Thời gian", hienThi: (r) => (r.bat_dau || r.ket_thuc ? `${ngayVN(r.bat_dau)} – ${ngayVN(r.ket_thuc)}` : "") },
          { nhan: "Ngân sách", phai: true, hienThi: (r) => { const chi = daChi.get(r.id) ?? 0; return r.ngan_sach > 0 ? <div>{tienVN(r.ngan_sach)}<div className={`text-[12.5px] ${chi > r.ngan_sach ? "text-canh-bao" : "text-muc-3"}`}>Đã chi {tienVN(chi)}</div></div> : <div>Đã chi {tienVN(chi)}<div className="text-[12.5px] text-muc-3">Chưa đặt ngân sách</div></div>; } },
          { nhan: "Phụ trách", hienThi: (r) => (r.owner_id ? tenNv.get(r.owner_id) : "") },
          { nhan: "Tiến độ", hienThi: (r) => {
            const hm = hmDs.filter((h) => h.chien_dich_id === r.id), vs = vDs.filter((v) => v.chien_dich_id === r.id), m = moiCua(r);
            const cb = canhBaoChienDich({ soViec: vs.length, coKpi: !coCot || !!(m.kpi_mo_ta || m.kpi_muc_tieu != null), hangMucTrong: hm.filter((h) => !vs.some((v) => v.hang_muc_id === h.id)).length, nganSach: r.ngan_sach, daChi: daChi.get(r.id) ?? 0, coBang });
            return <div className="min-w-[130px]"><ThanhTienDo pt={coBang ? tienDoChienDich(hm.map((h) => ({ id: h.id, trong_so: h.trong_so == null ? null : Number(h.trong_so) })), vs) : null} />{cb.length > 0 && <div className="mt-1 text-[12px] text-canh-bao">{cb.join(" · ")}</div>}</div>;
          } },
          { nhan: "Trạng thái", hienThi: (r) => <NhanTrangThai kieu={TT_CHIEN_DICH[r.trang_thai].kieu}>{TT_CHIEN_DICH[r.trang_thai].ten}</NhanTrangThai> },
          { nhan: "", hienThi: (r) => (
            <div className="flex flex-wrap justify-end gap-2">
              {(BUOC[r.trang_thai] ?? []).filter((b) => (b.duyet ? duyet : sua)).map((b) => <NutHop key={b.dich} kieu="chu" nhan={b.nhan} tieuDe={b.nhan} xacNhan={`${b.nhan} chiến dịch ${r.ma}?`} action={doiTrangThaiChienDich} an={{ id: r.id, trang_thai: b.dich }} nhanLuu={b.nhan} />)}
              {sua && r.trang_thai === "nhap" && <NutHop kieu="chu" nhan="Sửa" tieuDe="Sửa chiến dịch" truong={truong} action={luuChienDich} giaTri={{ id: r.id, ten: r.ten, muc_tieu: r.muc_tieu, kenh: r.kenh ?? "", nguon_id: r.nguon_id ?? "", chi_nhanh_id: r.chi_nhanh_id ?? "", ngan_sach: r.ngan_sach, bat_dau: r.bat_dau ?? "", ket_thuc: r.ket_thuc ?? "", owner_id: r.owner_id ?? "", ghi_chu: r.ghi_chu ?? "", ...giaTriMoi(r) }} rong />}
            </div>
          ) },
        ]} />
    </div>
  );
}
