import { yeuCauQuyen } from "@/lib/auth";
import { homNayHCM, ngayGioVN } from "@/lib/dinh-dang";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { Bang } from "@/components/ui/Table";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { NutHop, type Truong } from "@/components/ui/BieuMau";
import { CHI_TIEU_TRONG, COT_CHI_TIEU, TEN_CHI_TIEU, chuPhanTram, docThang, duocGiaoKpi, duocKhoaThang, khoaHienTai, phanTramDat, soViecGocPhong, taiCongViec, thucTeThang, TT_CON_LAM, type TrangThaiViec } from "@/lib/mkt-quan-tri";
import { layKhoa, layKpiThang, laySo, layViec, nguoiThaoTac, nhanSuMkt, tenNguoi } from "@/lib/mkt-quan-tri-db";
import { khoaThang, luuKpiThang } from "../actions";
import { BoLoc, ChuaBat, TheSo } from "../ui";

export const metadata = { title: "KPI tháng · Marketing" };

/** KPI tháng từng người (đặc tả 7): chỉ tiêu do quản trị phòng giao (ô trống = chưa giao, không mặc định); thực tế lấy từ sổ KPI (chỉ nghiệm thu). */
export default async function TrangKpiThang({ searchParams }: { searchParams: Promise<{ thang?: string }> }) {
  const nd = await yeuCauQuyen("mkt.xem");
  const sp = await searchParams, ng = await nguoiThaoTac(nd);
  const thang = docThang(sp.thang) ?? `${homNayHCM().slice(0, 7)}-01`;
  const [nhanSu, { coBang, ds: ct }, { so }, khoaDs, { ds: viec }] = await Promise.all([nhanSuMkt(), layKpiThang(thang), laySo({ tuThang: thang, denThang: thang }), layKhoa([thang]), layViec(ng)]);
  const khoa = khoaHienTai(khoaDs, thang);
  const caPhong = ng.quanTri || nd.vaiTro === "chu" || ng.duyet;
  const nguoi = caPhong ? nhanSu : nhanSu.filter((n) => n.id === nd.nhanVienId);
  const tenKhoa = khoa?.nguoi_id ? (await tenNguoi([khoa.nguoi_id])).get(khoa.nguoi_id) : "";
  const truong: Truong[] = [...COT_CHI_TIEU.map((k) => ({ ten: k, nhan: TEN_CHI_TIEU[k], loai: "chu" as const, goiY: "Trống = chưa giao" })), { ten: "ghi_chu", nhan: "Ghi chú", loai: "nhieu_dong", rong: true }];
  const dong = nguoi.map((n) => {
    const c = ct.find((x) => x.nguoi_id === n.id) ?? null, t = thucTeThang(so, n.id, thang, c ?? CHI_TIEU_TRONG);
    const gio = viec.filter((v) => v.nguoi_lam_id === n.id && TT_CON_LAM.includes(v.trang_thai as TrangThaiViec)).reduce((s, v) => s + Number(v.gio_du_kien ?? 0), 0);
    return { n, c, t, tai: taiCongViec(gio, c?.gio_kha_dung ?? null) };
  });
  const thangChu = `${thang.slice(5, 7)}/${thang.slice(0, 4)}`;
  return (
    <div>
      <TieuDeNoi quayLai={{ href: "/marketing/quan-tri", nhan: "Tổng quan" }} tieuDe={`KPI tháng ${thangChu}`} phu="Sản lượng chỉ tính việc đã NGHIỆM THU (duyệt chưa tính). Mục tiêu trống = chưa giao; mục tiêu 0 hiện N/A.">
        {coBang && duocKhoaThang(ng) && (khoa
          ? <NutHop kieu="phu" nhan="Mở khoá sổ tháng" tieuDe={`Mở khoá sổ KPI ${thangChu}`} an={{ thang, khoa: "0" }} action={khoaThang} nhanLuu="Mở khoá" truong={[{ ten: "ly_do", nhan: "Lý do mở khoá", loai: "nhieu_dong", rong: true, batBuoc: true }]} />
          : <NutHop kieu="phu" nhan="Khoá sổ tháng" tieuDe={`Khoá sổ KPI ${thangChu}?`} an={{ thang, khoa: "1" }} action={khoaThang} nhanLuu="Khoá sổ" xacNhan="Khoá rồi thì không nghiệm thu / mở lại / sửa chỉ tiêu của tháng này nữa cho tới khi mở khoá." />)}
      </TieuDeNoi>
      {!coBang && <ChuaBat chu="Chưa có dữ liệu, chờ bật phân hệ: bảng KPI tháng / sổ KPI chưa có trên cơ sở dữ liệu (chờ Sếp duyệt chạy migration 0486)." />}
      <BoLoc action="/marketing/quan-tri/kpi" o={[{ ten: "thang", nhan: "Tháng", loai: "chon", gt: thang.slice(0, 7), lc: Array.from({ length: 13 }, (_, i) => { const d = new Date(Date.UTC(Number(thang.slice(0, 4)), Number(thang.slice(5, 7)) - 1 - 6 + i, 1)); const m = d.toISOString().slice(0, 7); return { gia_tri: m, nhan: `${m.slice(5)}/${m.slice(0, 4)}` }; }) }]} />
      <div className="mb-4">
        <TheSo muc={[
          { nhan: "Sổ tháng", so: khoa ? "Đã khoá" : "Đang mở", ghiChu: khoa ? `${tenKhoa ?? ""} · ${ngayGioVN(khoa.luc)}` : undefined },
          { nhan: "Sản phẩm gốc nghiệm thu (tổng phòng)", so: coBang ? soViecGocPhong(so, thang) : null, ghiChu: "Bài viết + thiết kế cùng một bài tính một" },
          { nhan: "Người đã giao KPI", so: coBang ? ct.length : null },
        ]} />
      </div>
      <Bang noi duLieu={dong} khoa={(d) => d.n.id} trong="Không có nhân sự Marketing."
        cot={[
          { nhan: "Nhân sự", chinh: true, hienThi: (d) => d.n.ho_ten },
          { nhan: "Sản lượng / mục tiêu", phai: true, hienThi: (d) => <span className="tabular-nums">{d.t.sanLuong.toLocaleString("vi-VN")} / {d.c?.san_luong ?? "—"}<span className="block text-[12px] text-muc-3">{chuPhanTram(phanTramDat(d.t.sanLuong, d.c?.san_luong ?? null))}</span></span> },
          { nhan: "Điểm sản lượng", phai: true, hienThi: (d) => (d.t.diem == null ? <span className="text-muc-3">{d.t.thieuTrongSo ? `${d.t.thieuTrongSo} việc thiếu trọng số` : "—"}</span> : d.t.diem.toLocaleString("vi-VN")) },
          { nhan: "Đúng hạn", phai: true, hienThi: (d) => <span>{d.t.dungHan == null ? "N/A" : `${d.t.dungHan}%`}<span className="block text-[12px] text-muc-3">mục tiêu {d.c?.ty_le_dung_han ?? "—"}</span></span> },
          { nhan: "Chất lượng", phai: true, hienThi: (d) => <span>{d.t.chatLuong ?? "N/A"}<span className="block text-[12px] text-muc-3">mục tiêu {d.c?.chat_luong ?? "—"}</span></span> },
          { nhan: "Tải việc", phai: true, hienThi: (d) => (d.tai == null ? "N/A" : `${d.tai}%`) },
          { nhan: "", hienThi: (d) => (coBang && duocGiaoKpi(ng, d.n.id) && !khoa
            ? <NutHop kieu="chu" nhan={d.c ? "Sửa chỉ tiêu" : "Giao KPI"} tieuDe={`KPI ${thangChu} · ${d.n.ho_ten}`} an={{ nguoi_id: d.n.id, thang }} action={luuKpiThang} truong={truong} rong
                giaTri={Object.fromEntries([...COT_CHI_TIEU.map((k) => [k, d.c?.[k] == null ? "" : String(d.c[k])]), ["ghi_chu", d.c?.ghi_chu ?? ""]])} />
            : d.c ? <NhanTrangThai kieu="tot">Đã giao</NhanTrangThai> : <NhanTrangThai kieu="tram">Chưa giao</NhanTrangThai>) },
        ]} />
    </div>
  );
}
