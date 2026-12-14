import Link from "next/link";
import { yeuCauNoiBo } from "@/lib/auth";
import { coQuyen } from "@/lib/quyen";
import { sb } from "@/lib/db";
import { ngayVN, tienVN, ngayCuaIso } from "@/lib/dinh-dang";
import { LOAI_DX, TT_DX, HINH_THUC_CHI, PHAN_LOAI_VAT } from "@/lib/de-xuat";
import { luaChonKhoan } from "@/lib/danh-muc-chi";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { Tab } from "@/components/ui/Tab";
import { Bang } from "@/components/ui/Table";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { NutHop, type Truong } from "@/components/ui/BieuMau";
import { buocHienTai, soTienBangChu } from "@/lib/quy-trinh-duyet";
import { taiBuocDeXuat } from "@/lib/quy-trinh-duyet-server";
import { guiDeXuat, huyDeXuat, guiLaiDeXuat } from "../actions";

const TAB = [{ ma: "mua-sam", ten: "Mua sắm" }, { ma: "thanh-toan", ten: "Thanh toán" }, { ma: "tam-ung", ten: "Tạm ứng" }, { ma: "hoan-ung", ten: "Hoàn ứng" }, { ma: "hoan-khach", ten: "Hoàn trả khách" }];
const LOAI = { "mua-sam": "mua_sam", "thanh-toan": "thanh_toan", "tam-ung": "tam_ung", "hoan-ung": "hoan_ung", "hoan-khach": "hoan_khach" } as const;
const MO_TA = {
  mua_sam: "Đề nghị mua hàng hoá, vật tư gửi quản lý duyệt. Duyệt xong, bộ phận mua lập đơn mua từ đề xuất.",
  thanh_toan: "Đề xuất chi một khoản (nhà cung cấp, chi phí…). Duyệt xong, kế toán chi từ sổ quỹ.",
  tam_ung: "Tạm ứng chi phí công việc: phải hoàn ứng, còn khoản chưa hoàn ứng thì chưa xin được khoản mới. Tạm ứng lương: kế toán chi từ sổ quỹ và hệ thống tự trừ vào kỳ lương gần nhất.",
  hoan_ung: "Quyết toán một khoản tạm ứng đã chi: nhập tổng chi thực tế. Thừa thì nhân viên hoàn lại quỹ, thiếu thì công ty chi thêm; mỗi tạm ứng chỉ hoàn ứng một lần.",
  hoan_khach: "Hoàn tiền cho khách. Mọi giá trị đều cần Giám đốc (hạn mức không giới hạn) duyệt.",
} as const;

export default async function TrangDeXuat({ searchParams }: { searchParams: Promise<{ tab?: string; pham?: string }> }) {
  const nd = await yeuCauNoiBo();
  const xemHet = coQuyen(nd, "dexuat.duyet") || coQuyen(nd, "quy.ghi") || coQuyen(nd, "mua.tao");
  const { tab: t, pham } = await searchParams;
  const tab = (TAB.some((x) => x.ma === t) ? t! : "mua-sam") as keyof typeof LOAI;
  const loai = LOAI[tab];
  const tatCa = xemHet && pham === "tat-ca";
  const db = sb();
  let q = db.from("de_xuat").select("*").eq("loai", loai).order("tao_luc", { ascending: false }).limit(200);
  if (!tatCa) q = q.eq("nguoi_gui_id", nd.nhanVienId);
  else if (nd.chiNhanhId) q = q.eq("chi_nhanh_id", nd.chiNhanhId);
  const [{ data: dx }, { data: nv }, { data: cn }, { data: tuCu }, { data: hoanDa }, { data: khoan }] = await Promise.all([
    q, db.from("nhan_vien").select("id, ho_ten"), db.from("chi_nhanh").select("id, ten").eq("hoat_dong", true).order("thu_tu").order("ma"),
    loai === "hoan_ung" ? db.from("de_xuat").select("id, ma, tieu_de, so_tien").eq("loai", "tam_ung").eq("loai_tam_ung", "chi_phi").eq("trang_thai", "da_thuc_hien").eq("nguoi_gui_id", nd.nhanVienId) : Promise.resolve({ data: [] }),
    loai === "hoan_ung" ? db.from("de_xuat").select("de_xuat_goc_id").eq("loai", "hoan_ung").not("trang_thai", "in", "(tu_choi,huy)") : Promise.resolve({ data: [] }),
    loai === "thanh_toan" || loai === "tam_ung" ? db.from("loai_thu_chi").select("id, ten, hang_muc, thu_tu, hoat_dong").eq("huong", "chi").eq("he_thong", false).eq("hoat_dong", true) : Promise.resolve({ data: [] }),
  ]);
  const buocTheoDx = await taiBuocDeXuat((dx ?? []).map((r) => r.id));
  const daHoan = new Set((hoanDa ?? []).map((x) => x.de_xuat_goc_id));
  const gocLC = (tuCu ?? []).filter((x) => !daHoan.has(x.id)).map((x) => ({ gia_tri: x.id, nhan: `${x.ma} · ${tienVN(x.so_tien)} · ${x.tieu_de}` }));
  const ten = new Map((nv ?? []).map((n) => [n.id, n.ho_ten]));
  const truong: Truong[] = [
    { ten: "tieu_de", nhan: "Nội dung đề xuất", loai: "chu", batBuoc: true, rong: true },
    ...(loai === "tam_ung" ? [{ ten: "loai_tam_ung", nhan: "Loại tạm ứng", loai: "chon" as const, luaChon: [{ gia_tri: "luong", nhan: "Tạm ứng lương (trừ vào lương)" }, { gia_tri: "chi_phi", nhan: "Tạm ứng chi phí công việc (phải hoàn ứng)" }], batBuoc: true, rong: true }] : []),
    ...(loai === "hoan_ung" ? [{ ten: "de_xuat_goc_id", nhan: "Khoản tạm ứng cần hoàn ứng", loai: "chon" as const, luaChon: gocLC, batBuoc: true, rong: true, goiY: gocLC.length ? "Chọn khoản tạm ứng" : "Chưa có khoản tạm ứng nào cần hoàn" }] : []),
    { ten: "so_tien", nhan: loai === "mua_sam" ? "Dự toán (không bắt buộc)" : loai === "hoan_ung" ? "Tổng chi thực tế" : "Số tiền", loai: "tien", batBuoc: loai !== "mua_sam" },
    ...(loai === "tam_ung" || loai === "hoan_ung" ? [] : [{ ten: "doi_tuong", nhan: loai === "mua_sam" ? "Nhà cung cấp dự kiến" : "Trả cho", loai: "chu" as const }]),
    ...(nd.chiNhanhId ? [] : [{ ten: "chi_nhanh_id", nhan: "Chi nhánh", loai: "chon" as const, luaChon: (cn ?? []).map((c) => ({ gia_tri: c.id, nhan: c.ten })), batBuoc: true }]),
    ...(loai === "thanh_toan" || loai === "tam_ung" ? [
      { ten: "loai_thu_chi_id", nhan: "Khoản chi (Hạng mục › Khoản)", loai: "chon" as const, batBuoc: true, rong: true, luaChon: luaChonKhoan(khoan ?? []) },
      { ten: "hinh_thuc_chi", nhan: "Hình thức thanh toán", loai: "chon" as const, batBuoc: true, luaChon: Object.entries(HINH_THUC_CHI).map(([gia_tri, nhan]) => ({ gia_tri, nhan })) },
    ] : []),
    ...(loai === "thanh_toan" ? [{ ten: "phan_loai_vat", nhan: "Phân loại chi phí (hoá đơn VAT)", loai: "chon" as const, luaChon: Object.entries(PHAN_LOAI_VAT).map(([gia_tri, nhan]) => ({ gia_tri, nhan })) }] : []),
    ...(loai === "tam_ung" ? [{ ten: "hang_muc", nhan: "Hạng mục chi phí dự trù (mỗi dòng: Tên hạng mục | số tiền). Có hạng mục thì tổng tiền tự tính", loai: "nhieu_dong" as const, rong: true }] : []),
    ...(loai === "thanh_toan" || loai === "tam_ung" || loai === "hoan_khach" ? [
      { ten: "bo_phan", nhan: "Bộ phận", loai: "chu" as const },
      { ten: "ngan_hang", nhan: "Ngân hàng nhận tiền", loai: "chu" as const },
      { ten: "so_tai_khoan", nhan: "Số tài khoản người nhận", loai: "chu" as const },
      { ten: "chu_tai_khoan", nhan: "Họ tên chủ tài khoản", loai: "chu" as const },
    ] : []),
    { ten: "han_duyet", nhan: "Cần duyệt trước ngày", loai: "ngay" },
    ...(loai === "thanh_toan" || loai === "mua_sam" ? [{ ten: "ngay_can_chi", nhan: "Ngày cần chi / thanh toán (gửi trước ít nhất 3 ngày làm việc)", loai: "ngay" as const }, { ten: "link_dinh_kem", nhan: "Link hồ sơ liên quan (hợp đồng, báo giá, hoá đơn…)", loai: "chu" as const, rong: true }] : []),
    { ten: "noi_dung", nhan: "Chi tiết (hàng cần mua, lý do…)", loai: "nhieu_dong", rong: true },
  ];
  return (
    <div>
      <TieuDeNoi quayLai={{ href: "/noi-lam-viec", nhan: "Nơi làm việc" }} tieuDe="Đề xuất" phu={<>{MO_TA[loai]} Duyệt và xử lý ở <Link href="/noi-lam-viec/phe-duyet" className="text-nhan-dam hover:underline">Trung tâm phê duyệt</Link>.</>}>
        <NutHop nhan="Tạo đề xuất" tieuDe={`Đề xuất ${LOAI_DX[loai].toLowerCase()}`} truong={truong} action={guiDeXuat} an={{ loai }} giaTri={{ loai_tam_ung: "chi_phi" }} />
      </TieuDeNoi>
      <Tab muc={TAB} dang={tab} goc="/noi-lam-viec/de-xuat" them={tatCa ? "&pham=tat-ca" : ""} />
      {xemHet && (
        <div className="mb-4 flex gap-3 text-[14px]">
          <Link href={`/noi-lam-viec/de-xuat?tab=${tab}`} className={!tatCa ? "font-medium text-nhan-dam" : "text-muc-3 hover:text-muc"}>Của tôi</Link>
          <Link href={`/noi-lam-viec/de-xuat?tab=${tab}&pham=tat-ca`} className={tatCa ? "font-medium text-nhan-dam" : "text-muc-3 hover:text-muc"}>Tất cả</Link>
        </div>
      )}
      <Bang noi duLieu={dx ?? []} khoa={(r) => r.id} trong="Chưa có đề xuất nào."
        cot={[
          { nhan: "Mã", chinh: true, hienThi: (r) => r.ma }, { nhan: "Nội dung", hienThi: (r) => <div><span className="text-muc">{r.tieu_de}</span>{r.noi_dung && <div className="mt-0.5 text-[13px] text-muc-3">{r.noi_dung}</div>}{Array.isArray(r.hang_muc) && r.hang_muc.length > 0 && <ul className="mt-1 text-[12.5px] text-muc-3">{(r.hang_muc as { ten: string; so_tien: number }[]).map((h, i) => <li key={i}>• {h.ten}: {tienVN(h.so_tien)}</li>)}</ul>}{r.lan_gui > 1 && <div className="text-[12.5px] text-muc-3">Gửi lần {r.lan_gui}</div>}{r.ly_do && <div className="mt-0.5 text-[13px] text-loi">Lý do từ chối: {r.ly_do}</div>}</div> },
          { nhan: "Người gửi", hienThi: (r) => ten.get(r.nguoi_gui_id) ?? "" }, { nhan: "Ngày gửi", hienThi: (r) => ngayVN(ngayCuaIso(r.tao_luc)) },
          { nhan: "Số tiền", phai: true, hienThi: (r) => (r.so_tien ? <div>{tienVN(r.so_tien)}<div className="ml-auto max-w-[220px] text-[12px] leading-snug text-muc-3">{soTienBangChu(r.so_tien)}</div></div> : "") },
          { nhan: "Trạng thái", hienThi: (r) => <NhanTrangThai kieu={TT_DX[r.trang_thai].kieu}>{r.trang_thai === "cho_duyet" && buocHienTai(buocTheoDx.get(r.id) ?? []) ? `Chờ: ${buocHienTai(buocTheoDx.get(r.id) ?? [])?.ten}` : TT_DX[r.trang_thai].ten}</NhanTrangThai> },
          { nhan: "", hienThi: (r) => (r.nguoi_gui_id === nd.nhanVienId && r.trang_thai === "can_bo_sung" ? <span className="flex justify-end gap-3"><NutHop kieu="chu" nhan="Bổ sung và gửi lại" tieuDe={`Gửi lại ${r.ma} (lần ${r.lan_gui + 1})`} moTa={`Người duyệt yêu cầu: ${r.ly_do ?? ""}`} action={guiLaiDeXuat} an={{ id: r.id }} nhanLuu="Gửi lại" giaTri={{ noi_dung: r.noi_dung ?? "", link_dinh_kem: r.link_dinh_kem ?? "" }}
            truong={[{ ten: "noi_dung", nhan: "Chi tiết (sửa nếu cần)", loai: "nhieu_dong", rong: true }, { ten: "link_dinh_kem", nhan: "Link hồ sơ / chứng từ đã bổ sung", loai: "chu", rong: true }, { ten: "ghi_chu", nhan: "Ghi chú cho người duyệt", loai: "nhieu_dong", rong: true }]} /><NutHop kieu="chu" nguy nhan="Huỷ" tieuDe="Huỷ đề xuất" xacNhan={`Huỷ đề xuất ${r.ma}?`} action={huyDeXuat} an={{ id: r.id }} nhanLuu="Huỷ đề xuất" /></span> : r.nguoi_gui_id === nd.nhanVienId && r.trang_thai === "cho_duyet" ? <NutHop kieu="chu" nguy nhan="Huỷ" tieuDe="Huỷ đề xuất" xacNhan={`Huỷ đề xuất ${r.ma}?`} action={huyDeXuat} an={{ id: r.id }} nhanLuu="Huỷ đề xuất" /> : null) },
        ]} />
    </div>
  );
}
