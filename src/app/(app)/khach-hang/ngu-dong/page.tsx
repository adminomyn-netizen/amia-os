import Link from "next/link";
import { yeuCauQuyen } from "@/lib/auth";
import { sb } from "@/lib/db";
import { ngayVN, soVN } from "@/lib/dinh-dang";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { Bang } from "@/components/ui/Table";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { docQuyDinh } from "@/lib/quy-dinh";
import { coQuyen } from "@/lib/quyen";
import { NutHop, type Truong } from "@/components/ui/BieuMau";
import { luaChonNhanVien } from "@/lib/lua-chon-nhan-vien";
import { KHOANG_NGU_DONG, ptDot, tongDot } from "@/lib/danh-thuc";
import { dongDotDanhThuc, taoDotDanhThuc } from "./actions";

/** Khách NGỦ ĐÔNG (đặc tả CRM 02/12/2026): đủ N ngày (mặc định 90) không có lịch hẹn và không phát sinh đơn, hiện không có lịch sắp tới. Khác "đã mất" (180 ngày) của báo cáo KPI. */
export default async function TrangNguDong({ searchParams }: { searchParams: Promise<{ moc?: string }> }) {
  const nd = await yeuCauQuyen("khach.xem");
  const sp = await searchParams;
  const qd = await docQuyDinh();
  const moc = Math.min(Math.max(Number(sp.moc) || qd.nguDongNgay, 30), 720);
  const db = sb();
  const { data } = await db.rpc("ds_khach_ngu_dong", { p_cn: nd.chiNhanhId ?? undefined, p_ngay: moc, p_gioi_han: 300 });
  const ds = data ?? [];
  const idsNv = [...new Set(ds.map((x) => x.nguoi_phu_trach_id).filter((x): x is string => !!x))];
  const { data: nv } = idsNv.length ? await db.from("nhan_vien").select("id, ho_ten").in("id", idsNv) : { data: [] as { id: string; ho_ten: string }[] };
  const ten = new Map((nv ?? []).map((n) => [n.id, n.ho_ten]));
  const nguDong = ds.filter((x) => x.so_ngay < 180).length;
  // 2.6 CRM Đợt 2: đợt đánh thức (20 đợt gần nhất) + số đếm từng đợt.
  const sua = coQuyen(nd, "khach.sua");
  let qDot = db.from("danh_thuc_dot").select("id, ma, ten, ngay_bat_dau, so_khach, dong_luc, chi_nhanh_id, tu_ngay, den_ngay").order("tao_luc", { ascending: false }).limit(20);
  if (nd.chiNhanhId) qDot = qDot.eq("chi_nhanh_id", nd.chiNhanhId);
  const [{ data: dots }, { data: nhom }, { data: nvGoi }] = await Promise.all([
    qDot,
    sua ? db.from("nhom_khach").select("id, ten").eq("hoat_dong", true).order("ten") : Promise.resolve({ data: [] as { id: string; ten: string }[] }),
    sua ? (nd.chiNhanhId ? db.from("nhan_vien").select("id, ho_ten, vai_tro").eq("hoat_dong", true).eq("chi_nhanh_id", nd.chiNhanhId) : db.from("nhan_vien").select("id, ho_ten, vai_tro").eq("hoat_dong", true)) : Promise.resolve({ data: [] as { id: string; ho_ten: string; vai_tro: string }[] }),
  ]);
  const tongs = await Promise.all((dots ?? []).map((d) => db.rpc("ds_danh_thuc", { p_dot: d.id }).then((r) => tongDot(r.data ?? []))));
  const dongDot = (dots ?? []).map((d, i) => ({ ...d, t: tongs[i] }));
  const truongDot: Truong[] = [
    { ten: "ten", nhan: "Tên đợt", loai: "chu", batBuoc: true, rong: true, goiY: "Ví dụ: Đánh thức khách trị nám tháng 12" },
    { ten: "khoang", nhan: "Nhóm theo thời gian ngủ đông", loai: "chon", batBuoc: true, luaChon: KHOANG_NGU_DONG.map((k) => ({ gia_tri: k.ma, nhan: k.nhan })) },
    { ten: "nhom_id", nhan: "Nhóm khách (tuỳ chọn)", loai: "chon", luaChon: [{ gia_tri: "", nhan: "Mọi nhóm" }, ...(nhom ?? []).map((n) => ({ gia_tri: n.id, nhan: n.ten }))] },
    { ten: "so_khach", nhan: "Số khách tối đa", loai: "so", ghiChu: "Lấy khách có lần đến cuối gần nhất trước (dễ đánh thức hơn). Tối đa 500." },
    { ten: "nguoi_goi", nhan: "Người gọi", loai: "nhieu", batBuoc: true, rong: true, luaChon: luaChonNhanVien((nvGoi ?? []).filter((n) => n.vai_tro !== "nha_dau_tu")), ghiChu: "Chia đều khách cho những người được chọn. Khách hiện ở tab Đánh thức khách của màn Việc gọi hôm nay." },
  ];
  return (
    <div>
      <TieuDeNoi quayLai={{ href: "/khach-hang", nhan: "Khách hàng" }} tieuDe="Khách ngủ đông" phu={<>Từ {moc} ngày không có lịch hẹn và không phát sinh đơn (khách có thẻ liệu trình tính từ buổi cuối), hiện không có lịch sắp tới. Từ 180 ngày trở đi báo cáo KPI tính là “mất khách”; ở đây vẫn liệt kê để tư vấn viên gọi đánh thức. Mốc đổi ở cấu hình <code>khach.ngu_dong_ngay</code>. Hiện tối đa 300 khách mới nhất.</>} />
      <section aria-label="Đợt đánh thức" className="mb-6">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[15px] font-semibold text-muc">Đợt đánh thức</h2>
          {sua && <NutHop nhan="Tạo đợt đánh thức" tieuDe="Tạo đợt đánh thức khách ngủ đông" moTa="Chọn nhóm khách, giao người gọi. Kết quả gọi ghi ở màn Việc gọi hôm nay; phần mềm tự đếm khách đặt lịch lại và quay lại trong 30 ngày."
            truong={truongDot} action={taoDotDanhThuc} giaTri={{ khoang: "90-180", so_khach: 50, nhom_id: "" }} nhanLuu="Tạo đợt" rong />}
        </div>
        <p className="mb-2 text-[12.5px] text-muc-3">Khách đã nằm trong một đợt còn mở (30 ngày gần đây) không bị chọn lại. Quay lại = khách đến thật (lịch hoàn thành, hoá đơn, buổi đã làm) trong 30 ngày từ ngày bắt đầu đợt.</p>
        <Bang noi duLieu={dongDot} khoa={(r) => r.id} trong="Chưa có đợt đánh thức nào."
          cot={[
            { nhan: "Đợt", chinh: true, hienThi: (r) => <div><Link href={`/khach-hang/ngu-dong/dot/${r.id}`} className="font-medium text-nhan-dam hover:underline">{r.ten}</Link><div className="text-[12.5px] text-muc-3">{r.ma} · từ {ngayVN(r.ngay_bat_dau)}</div></div> },
            { nhan: "Khách", phai: true, hienThi: (r) => soVN(r.t.khach) },
            { nhan: "Đã gọi", phai: true, hienThi: (r) => <>{soVN(r.t.daGoi)} <span className="text-muc-3">· {ptDot(r.t.daGoi, r.t.khach)}</span></> },
            { nhan: "Liên lạc được", phai: true, hienThi: (r) => <>{soVN(r.t.lienLac)} <span className="text-muc-3">· {ptDot(r.t.lienLac, r.t.khach)}</span></> },
            { nhan: "Đặt lịch lại", phai: true, hienThi: (r) => <>{soVN(r.t.datLich)} <span className="text-muc-3">· {ptDot(r.t.datLich, r.t.khach)}</span></> },
            { nhan: "Quay lại (30 ngày)", phai: true, hienThi: (r) => <>{soVN(r.t.quayLai)} <span className="text-muc-3">· {ptDot(r.t.quayLai, r.t.khach)}</span></> },
            { nhan: "", hienThi: (r) => (r.dong_luc ? <NhanTrangThai kieu="tram">Đã đóng</NhanTrangThai>
              : sua ? <NutHop kieu="chu" nhan="Đóng đợt" tieuDe={`Đóng đợt ${r.ten}?`} moTa="Khách của đợt rời màn Việc gọi hôm nay. Số đếm quay lại vẫn xem được." an={{ id: r.id }} action={dongDotDanhThuc} nhanLuu="Đóng đợt" />
              : <NhanTrangThai kieu="cho">Đang mở</NhanTrangThai>) },
          ]} />
      </section>
      <p className="mb-3 text-[13.5px] text-muc-2">{soVN(ds.length)} khách trong danh sách · {soVN(nguDong)} đang “ngủ đông” (dưới 180 ngày) · {soVN(ds.length - nguDong)} từ 180 ngày. Mốc khác: <Link className="text-nhan-dam hover:underline" href="?moc=60">60</Link> · <Link className="text-nhan-dam hover:underline" href="?moc=90">90</Link> · <Link className="text-nhan-dam hover:underline" href="?moc=120">120</Link> · <Link className="text-nhan-dam hover:underline" href="?moc=180">180</Link> ngày.</p>
      <Bang noi duLieu={ds} khoa={(r) => r.khach_id} trong="Không có khách ngủ đông ở mốc này."
        cot={[
          { nhan: "Khách", chinh: true, hienThi: (r) => <div><Link href={`/khach-hang/${r.khach_id}`} className="text-nhan-dam hover:underline">{r.ho_ten}</Link><div className="text-[12.5px] text-muc-3">{r.ma}</div></div> },
          { nhan: "Hoạt động cuối", hienThi: (r) => ngayVN(r.cuoi) },
          { nhan: "Đã bao lâu", hienThi: (r) => <NhanTrangThai kieu={r.so_ngay >= 180 ? "tram" : "cho"}>{r.so_ngay} ngày{r.so_ngay >= 180 ? " · ≥180" : ""}</NhanTrangThai> },
          { nhan: "Người phụ trách", hienThi: (r) => (r.nguoi_phu_trach_id ? ten.get(r.nguoi_phu_trach_id) ?? "" : "") },
        ]} />
    </div>
  );
}
