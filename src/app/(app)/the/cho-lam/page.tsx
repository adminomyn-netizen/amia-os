import { yeuCauMotTrong } from "@/lib/auth";
import { coQuyen, duocKetThucBuoi } from "@/lib/quyen";
import { sb } from "@/lib/db";
import { homNayHCM, ngayVN } from "@/lib/dinh-dang";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { Tab } from "@/components/ui/Tab";
import { KhachChoLam } from "@/components/the/KhachChoLam";
import { docBuoiCho, docQuyTrinh } from "@/lib/buoi-cho-lam";
import { luaChonNhanVien } from "@/lib/lua-chon-nhan-vien";
import { canhBaoChoNguoiDung } from "@/lib/cong-no-canh-bao-nd";
import { duocBoQuaChan } from "@/lib/quy-dinh";
import { docYKhoaChoLam } from "@/lib/y-khoa-may-chu";
import { xemDaiQuaGio } from "@/lib/buoi-qua-gio-tinh";
import { docBuoiQuaGio, layNguongQuaGio } from "@/lib/buoi-qua-gio";
import { DaiBuoiQuaGio } from "@/components/the/DaiBuoiQuaGio";
import { xemBaoCaoGhiChu } from "@/lib/ghi-chu-ktv";
import { BaoCaoGhiChuKtv } from "@/components/the/BaoCaoGhiChuKtv";

/** Khách chờ làm: thu ngân / lễ tân chuyển khách cho chuyên viên trị liệu bằng nút Gửi chuyên viên làm.
 *  Tab "Của tôi" = khách chuyển cho chính người đang xem; tab "Cả chi nhánh" = bảng theo dõi trong ngày cho thu ngân / quản lý. */
export default async function TrangKhachChoLam({ searchParams }: { searchParams: Promise<{ tab?: string; tu?: string; den?: string; nv?: string; cn?: string; thieu?: string }> }) {
  // Chuyên viên trị liệu / bác sĩ không có "the.xem" nhưng có "the.thuchien": vẫn phải mở được khách chuyển cho mình
  // (chị Lâm 17/11/2026: bấm thông báo trên chuông bị đẩy về Trang chủ "Vai trò của bạn không mở được trang vừa chọn").
  const nd = await yeuCauMotTrong(["the.xem", "the.thuchien", "ban.tao"]);
  const xemChung = coQuyen(nd, "the.xem") || coQuyen(nd, "ban.tao");
  const sp = await searchParams;
  const homNay = homNayHCM();
  const thaoTacChung = coQuyen(nd, "ban.tao") || coQuyen(nd, "the.dieuchinh");
  const macDinh = ["ktv", "bac_si"].includes(nd.vaiTro) ? "toi" : "chi_nhanh";
  // Tab "Ghi chú KTV" (Seoul Spa 24/12/2026): báo cáo ghi chú buổi đã làm xong, cho Chủ / Kỹ thuật / Quản lý / Bác sĩ / Chỉ xem.
  const xemGhiChu = xemBaoCaoGhiChu(nd);
  const tab = sp.tab === "ghi_chu" && xemGhiChu ? "ghi_chu" : !xemChung ? "toi" : sp.tab === "toi" || sp.tab === "chi_nhanh" ? sp.tab : macDinh;
  const dsTab = [{ ma: "toi", ten: "Của tôi" }, ...(xemChung ? [{ ma: "chi_nhanh", ten: "Cả chi nhánh hôm nay" }] : []), ...(xemGhiChu ? [{ ma: "ghi_chu", ten: "Ghi chú KTV" }] : [])];
  const hienTab = dsTab.length > 1;
  if (tab === "ghi_chu") {
    return (
      <>
        <TieuDeNoi tieuDe="Khách chờ làm" quayLai={xemChung ? { href: "/the", nhan: "Thẻ liệu trình" } : undefined}
          phu="Ghi chú chuyên viên trị liệu ghi lúc Kết thúc buổi, kèm ngày và nội dung lần tới. Lọc buổi thiếu ghi chú để nhắc chuyên viên ghi đủ." />
        {hienTab && <Tab goc="/the/cho-lam" dang={tab} muc={dsTab} />}
        <BaoCaoGhiChuKtv loc={sp} chiNhanhCoDinh={nd.chiNhanhId} homNay={homNay} />
      </>
    );
  }
  const db = sb();
  // Dải đỏ buổi đang làm quá giờ (Seoul Spa 24/12/2026, mục 1): quản lý + thu ngân thấy cả chi nhánh, ngưỡng ở Cài đặt › Các thiết lập khác (mặc định 3 giờ).
  const pQuaGio = xemDaiQuaGio(nd) ? layNguongQuaGio().then(async (n) => ({ nguong: n, ds: await docBuoiQuaGio(nd.chiNhanhId, n) })).catch(() => null) : Promise.resolve(null);
  const [ds, { data: nv }] = await Promise.all([
    docBuoiCho({ chiNhanhId: nd.chiNhanhId, ngay: homNay, ...(tab === "toi" ? { nvId: nd.nhanVienId } : {}) }),
    db.from("nhan_vien").select("id, ho_ten, vai_tro").eq("hoat_dong", true).order("ho_ten"),
  ]);
  const nvLC = luaChonNhanVien(nv ?? []);
  const bacSiLC = [{ gia_tri: "", nhan: "Không có" }, ...(nv ?? []).filter((n) => n.vai_tro === "bac_si").map((n) => ({ gia_tri: n.id, nhan: n.ho_ten }))];
  const coThaoTac = coQuyen(nd, "the.thuchien") || coQuyen(nd, "ban.tao");
  const thaoTacIds = coThaoTac ? ds.filter((r) => thaoTacChung || r.nvIds.includes(nd.nhanVienId) || r.chuyenBoi === nd.nhanVienId).map((r) => r.id) : [];
  const quyTrinh = await docQuyTrinh(ds, homNay);
  const mo = ds.filter((r) => r.trangThai === "cho_lam" || r.trangThai === "dang_lam"), dong = ds.filter((r) => !mo.includes(r));
  // Cảnh báo thu ngân (0400) cho khách đang chờ / đang làm. Công tắc tắt hoặc không có quyền no.thu (KTV, tư vấn) thì rỗng, không gọi RPC.
  const canhBao = Object.fromEntries(await canhBaoChoNguoiDung(nd, mo.map((r) => r.khachId)));
  // Cảnh báo y khoa (việc 5): thai kỳ / dị ứng của khách đang chờ / đang làm, dịch vụ có cờ chống chỉ định thai kỳ. Đỏ ở từng lượt.
  const yKhoa = await docYKhoaChoLam(nd, mo.map((r) => r.khachId), mo.map((r) => r.dichVuId));
  const dem = (t: string) => ds.filter((r) => r.trangThai === t).length;
  const quaGio = await pQuaGio;

  return (
    <>
      <TieuDeNoi tieuDe="Khách chờ làm" quayLai={xemChung ? { href: "/the", nhan: "Thẻ liệu trình" } : undefined}
        phu={`Thu ngân bấm "Gửi chuyên viên làm" (Thu ngân, thẻ, hồ sơ khách, lịch hẹn) thì khách hiện ở đây. Chuyên viên bấm Bắt đầu làm (xác nhận dịch vụ), làm bước nào tích bước đó, trả khách thì bấm Kết thúc: lúc đó mới trừ 1 buổi, ghi doanh thu và ra phiếu vật tư. Hôm nay ${ngayVN(homNay)}.`} />
      {quaGio && <DaiBuoiQuaGio ds={quaGio.ds} nguongGio={quaGio.nguong} homNay={homNay} />}
      {hienTab && <Tab goc="/the/cho-lam" dang={tab} muc={dsTab} />}
      <p className="mb-4 flex flex-wrap gap-x-4 gap-y-1 text-[13.5px] text-muc-3" aria-live="polite">
        <span>Chờ làm <b className="font-semibold text-canh-bao">{dem("cho_lam")}</b></span>
        <span>Đang làm <b className="font-semibold text-nhan-dam">{dem("dang_lam")}</b></span>
        <span>Đã làm xong <b className="font-semibold text-muc">{dem("xong")}</b></span>
        {dem("tra_lai") + dem("huy") > 0 && <span>Trả lại / không làm <b className="font-semibold text-loi">{dem("tra_lai") + dem("huy")}</b></span>}
      </p>
      <section aria-label="Khách đang chờ và đang làm" className="space-y-3">
        <KhachChoLam ds={mo} canhBao={canhBao} boQuaCamKet={duocBoQuaChan(nd)} yKhoa={yKhoa} coLienKetThe={xemChung} nhanVien={nvLC} bacSi={bacSiLC} thaoTacIds={thaoTacIds} ketThuc={duocKetThucBuoi(nd)} quyTrinh={quyTrinh}
          trong={tab === "toi" ? "Chưa có khách nào chuyển cho bạn. Khi thu ngân chuyển, khách hiện ở đây và chuông thông báo sẽ báo." : "Chưa có khách nào đang chờ làm."} />
      </section>
      {dong.length > 0 && (
        <section aria-label="Đã xử lý hôm nay" className="mt-8 space-y-3">
          <h2 className="text-[15px] font-semibold text-muc">Đã xử lý hôm nay</h2>
          <KhachChoLam ds={dong} coLienKetThe={xemChung} nhanVien={nvLC} bacSi={bacSiLC} thaoTacIds={[]} ketThuc={false} />
        </section>
      )}
    </>
  );
}
