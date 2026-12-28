import { layNguoiDungDangNhap } from "@/lib/auth";
import { sb } from "@/lib/db";
import { tatCaChiNhanh } from "@/lib/chi-nhanh";
import { congNgay, homNayHCM } from "@/lib/dinh-dang";
import { chucNangCon, coMotQuyen, locMenu, sapXepNgang } from "@/lib/nav";
import { moduleTheoMa } from "@/lib/module";
import { NHAN_VAI_TRO } from "@/lib/quyen";
import { Suspense } from "react";
import { ThanhBen, type MucNgang } from "@/components/layout/ThanhNgang";
import { DauTrangMay } from "@/components/layout/DauTrangMay";
import { DauTrang } from "@/components/layout/DauTrang";
import { ThanhTabDuoi } from "@/components/layout/ThanhTabDuoi";
import { CuonVeDau } from "@/components/layout/CuonVeDau";
import { ThanhTai } from "@/components/layout/ThanhTai";
// Amia Bot (khung chat nổi) tắt hẳn theo chị Lâm 02/12/2026; bật lại: nhập ChatNoi từ "@/components/chat/ChatNoi" và gắn lại dưới đây.
import { CanhBaoQuaGio } from "@/components/layout/CanhBaoQuaGio";
import { phamViQuaGio } from "@/lib/qua-gio";
import { BatThongBao } from "@/components/trang-chu/BatThongBao";
import { DaiSoLieuHomNay } from "@/components/kpi/DaiSoLieuHomNay";
import { KhenThuong } from "@/components/khen-thuong/KhenThuong";

/** Thanh bên + chấm đỏ số lịch hẹn hôm nay (như SalonHero). Lỗi truy vấn thì thôi (không chấm), không làm hỏng khung trang. */
async function ThanhBenCoDem({ muc, cn }: { muc: MucNgang[]; cn: string | undefined }) {
  let demLich = 0;
  if (cn) {
    try {
      const hn = homNayHCM();
      demLich = (await sb().from("lich_hen").select("id", { count: "exact", head: true }).eq("chi_nhanh_id", cn).gte("bat_dau", new Date(`${hn}T00:00:00+07:00`).toISOString()).lt("bat_dau", new Date(`${congNgay(hn, 1)}T00:00:00+07:00`).toISOString()).not("trang_thai", "in", "(huy,khong_den)")).count ?? 0;
    } catch { demLich = 0; }
  }
  return <ThanhBen muc={muc.map((m) => (m.duong_dan === "/lich-hen" ? { ...m, dem: demLich } : m))} />;
}

/** Khung dùng chung: thanh menu ngang (máy tính) / đầu trang + thanh tab dưới (điện thoại) đứng yên khi đổi trang, chỉ phần nội dung bên dưới đổi; trang cũ đứng yên tới khi trang mới sẵn sàng, có vạch chạy ThanhTai (bỏ loading.tsx nhấp nháy 15/11/2026). */
export default async function KhungUngDung({ children }: { children: React.ReactNode }) {
  const nd = await layNguoiDungDangNhap(true);
  const dsMuc = nd.phaiDoiMatKhau ? [] : locMenu(nd);
  const muc = dsMuc.map((m) => ({ ten: m.ten, duong_dan: m.duong_dan, nhom: m.nhom, moTa: m.moTa }));
  // Danh sách chi nhánh nhớ đệm 2 phút (xoá ngay khi sửa chi nhánh): khỏi hỏi CSDL 2 lần ở MỌI trang.
  const dsChiNhanh = await tatCaChiNhanh().catch(() => []);
  // Chấm đỏ số lịch hẹn hôm nay KHÔNG chặn khung: thanh bên hiện ngay không chấm, truy vấn đếm xong mới điền (xem ThanhBenCoDem).
  const cnDem = dsMuc.some((m) => m.duong_dan === "/lich-hen") ? (nd.chiNhanhId ?? dsChiNhanh.find((c) => c.hoat_dong)?.id) : undefined;
  const mucNgang = sapXepNgang(dsMuc.map((m) => ({ ten: m.ten, ngan: m.ngan ?? m.ten, duong_dan: m.duong_dan, nhom: m.nhom, moTa: m.moTa, con: chucNangCon(nd, m.duong_dan), dem: 0 })));
  const mdCD = moduleTheoMa("cai-dat");
  const caiDat = nd.phaiDoiMatKhau || !mdCD || !coMotQuyen(nd, mdCD.quyen) ? [] : mdCD.nhom
    .map((g) => ({ nhan: g.thuMuc ? `${g.thuMuc} · ${g.nhan}` : g.nhan, the: g.the.filter((t) => coMotQuyen(nd, t.quyen)).map((t) => ({ ten: t.ten, moTa: t.moTa, duongDan: t.duongDan })) }))
    .filter((g) => g.the.length > 0);
  const chiNhanh = nd.chiNhanhId ? (dsChiNhanh.find((c) => c.id === nd.chiNhanhId)?.ten ?? null) : null;
  // Vai trò theo từng chi nhánh: người được vào ≥ 2 chi nhánh thì bảng tài khoản có nút "Chọn" đổi chi nhánh làm việc.
  const coSo = nd.dsCoSo.length > 1 ? nd.dsCoSo.filter((c) => c.chinh || c.chiNhanhId === nd.chiNhanhId || dsChiNhanh.some((x) => x.id === c.chiNhanhId && x.hoat_dong)).map((c) => ({ id: c.chiNhanhId, ten: dsChiNhanh.find((x) => x.id === c.chiNhanhId)?.ten ?? "Chi nhánh", vai: NHAN_VAI_TRO[c.vaiTro], dang: c.chiNhanhId === nd.chiNhanhId })) : undefined;
  return (
    <div className="khung-di-dong flex min-h-screen w-full flex-col">
      <Suspense fallback={null}><ThanhTai /></Suspense>
      <DauTrangMay hoTen={nd.hoTen} vaiTro={NHAN_VAI_TRO[nd.vaiTro]} chucDanh={nd.chucDanh} email={nd.email} chiNhanh={chiNhanh} anh={nd.anhDaiDien} caiDat={caiDat} coSo={coSo} />
      <div className="flex min-h-0 min-w-0 flex-1">
        <Suspense fallback={<ThanhBen muc={mucNgang} />}><ThanhBenCoDem muc={mucNgang} cn={cnDem} /></Suspense>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <DauTrang hoTen={nd.hoTen} vaiTro={nd.vaiTro} chucDanh={nd.chucDanh} email={nd.email} chiNhanh={chiNhanh} anh={nd.anhDaiDien} caiDat={caiDat} coSo={coSo} />
          {!nd.phaiDoiMatKhau && <DaiSoLieuHomNay />}
          <main id="noi-dung-chinh" className="noi-dung-cuon min-h-0 flex-1 px-4 pb-8 pt-6 lg:px-10 lg:pb-16 lg:pt-6">{children}</main>
          {!nd.phaiDoiMatKhau && nd.vaiTro !== "nha_dau_tu" && <BatThongBao bieuNgu khachCho={nd.vaiTro === "ktv" || nd.vaiTro === "bac_si"} />}
          <CuonVeDau />
          {muc.length > 0 && <ThanhTabDuoi muc={muc} />}
          {!nd.phaiDoiMatKhau && phamViQuaGio(nd) !== "khong" && <CanhBaoQuaGio />}
          {!nd.phaiDoiMatKhau && nd.vaiTro !== "nha_dau_tu" && <KhenThuong />}
        </div>
      </div>
    </div>
  );
}
