import Link from "next/link";
import { NutXuatExcel } from "@/components/ui/NutXuatExcel";
import { yeuCauQuyen } from "@/lib/auth";
import { coQuyen } from "@/lib/quyen";
import { sb } from "@/lib/db";
import { congNgay, homNayHCM, ngayVN, tienVN } from "@/lib/dinh-dang";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { Bang } from "@/components/ui/Table";
import { HangChiSo } from "@/components/ui/HangChiSo";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { NutHop, type Truong } from "@/components/ui/BieuMau";
import { docQuyDinh } from "@/lib/quy-dinh";
import { nhomNoTheoQuaHan, TEN_NHOM_NO, VIEC_NHOM_NO, type NhomNo } from "@/lib/quy-dinh-tinh";
import { docDanhGiaNo, NHAN_DANH_GIA } from "@/lib/cong-no-danh-gia";
import { capNhatGhiChuKt, capNhatXuLyNo } from "./actions";

/** 6 nhóm tuổi nợ và người phụ trách theo quy trình thu nợ (tuổi nợ tính từ ngày kế tiếp ngày đến hạn). */
const NHOM = [
  { ma: "chua", ten: "Chưa đến hạn", chu: "Theo dõi", den: 0 }, { ma: "1-7", ten: "1–7 ngày", chu: "Tư vấn nhắc", den: 7 }, { ma: "8-15", ten: "8–15 ngày", chu: "Trưởng bộ phận cùng nhắc", den: 15 },
  { ma: "16-30", ten: "16–30 ngày", chu: "Giám đốc chi nhánh cam kết phương án", den: 30 }, { ma: "31-60", ten: "31–60 ngày", chu: "Kế toán trưởng kiểm soát", den: 60 }, { ma: "60+", ten: "Trên 60 ngày", chu: "Ban Giám đốc quyết định thu hồi / dự phòng", den: 99999 },
] as const;
const TT: Record<string, { ten: string; kieu: "tot" | "cho" | "loi" | "tram" }> = { dang_nhac: { ten: "Đang nhắc", kieu: "cho" }, da_cam_ket: { ten: "Đã cam kết", kieu: "tot" }, tranh_chap: { ten: "Đang tranh chấp", kieu: "loi" } };

export default async function TrangCongNoKhach() {
  const nd = await yeuCauQuyen("baocao.tien");
  if (!coQuyen(nd, "baocao.tong")) return <p className="text-[14px] text-muc-3">Bạn không có quyền xem mục này (cần quyền xem số tổng).</p>;
  const sua = coQuyen(nd, "no.thu");
  const db = sb(), hom = homNayHCM();
  let q = db.from("hoa_don").select("id, ma, khach_id, chi_nhanh_id, ngay_hd, con_no, tong_phai_thu, da_thu").eq("trang_thai", "hoan_thanh").gt("con_no", 0).order("ngay_hd").limit(1000);
  if (nd.chiNhanhId) q = q.eq("chi_nhanh_id", nd.chiNhanhId);
  const [{ data: hd }, { data: xl }, qd, { data: nv }, { data: gc }] = await Promise.all([q, db.from("cong_no_khach_xu_ly").select("*"), docQuyDinh(), db.from("nhan_vien").select("id, ho_ten, hoat_dong").order("ho_ten"), db.from("cong_no_ghi_chu_kt").select("*")]);
  const danhGia = await docDanhGiaNo(db, hd ?? []), ghiChu = new Map((gc ?? []).map((g) => [g.hoa_don_id, g]));
  const han = qd.hanNoNgay;
  const ids = [...new Set((hd ?? []).map((h) => h.khach_id).filter(Boolean))] as string[];
  const { data: khach } = ids.length ? await db.from("khach_hang").select("id, ma, ho_ten").in("id", ids) : { data: [] as { id: string; ma: string; ho_ten: string }[] };
  const tenKhach = new Map((khach ?? []).map((k) => [k.id, k])), xuLy = new Map((xl ?? []).map((x) => [x.hoa_don_id, x])), tenNv = new Map((nv ?? []).map((n) => [n.id, n.ho_ten]));
  // Chỉ người đang làm; khi sửa giữ người đang gắn (kể cả đã nghỉ) để không mất giá trị.
  const lcNv = (giu?: string | null) => [{ gia_tri: "", nhan: "—" }, ...(nv ?? []).filter((n) => n.hoat_dong || n.id === giu).map((n) => ({ gia_tri: n.id, nhan: n.hoat_dong ? n.ho_ten : `${n.ho_ten} (đã nghỉ)` }))];
  const dong = (hd ?? []).map((h) => {
    const denHan = congNgay(h.ngay_hd, han), tuoi = hom > denHan ? Math.round((new Date(`${hom}T00:00:00Z`).getTime() - new Date(`${denHan}T00:00:00Z`).getTime()) / 86400000) : 0;
    const nhom = tuoi === 0 ? NHOM[0] : NHOM.find((n, i) => i > 0 && tuoi <= n.den) ?? NHOM[5];
    return { ...h, denHan, tuoi, nhom, nhom4: nhomNoTheoQuaHan(tuoi, qd.mocNo), xl: xuLy.get(h.id), dg: danhGia.get(h.id), gc: ghiChu.get(h.id) };
  }).sort((a, b) => b.tuoi - a.tuoi);
  const tongTheo = (ma: string) => dong.filter((d) => d.nhom.ma === ma && d.xl?.trang_thai !== "tranh_chap").reduce((s, d) => s + Number(d.con_no), 0);
  // Nhóm nợ 1–4 theo BẢN CHỐT 02/12/2026 (mục H): không phạt, không lãi; nhóm 3 khoá đặt lịch mới (khi công tắc bật), nhóm 4 chờ xử lý theo hợp đồng công nợ.
  const tongNhom = (n: NhomNo) => dong.filter((d) => d.nhom4 === n && d.xl?.trang_thai !== "tranh_chap").reduce((s, d) => s + Number(d.con_no), 0);
  const nhomCuaKhach = new Map<string, NhomNo>();
  for (const d of dong) if (d.khach_id) nhomCuaKhach.set(d.khach_id, Math.max(nhomCuaKhach.get(d.khach_id) ?? 1, d.nhom4) as NhomNo);
  const demKhach = (n: NhomNo) => [...nhomCuaKhach.values()].filter((x) => x === n).length;
  const biKhoa = demKhach(3) + demKhach(4);
  const tranhChap = dong.filter((d) => d.xl?.trang_thai === "tranh_chap");
  const tongDg = (k: keyof typeof NHAN_DANH_GIA) => { const l = dong.filter((d) => d.dg?.kieu === k); return { nhan: NHAN_DANH_GIA[k].ten, so: tienVN(l.reduce((s, d) => s + Number(d.con_no), 0)), ghiChu: `${l.length} hoá đơn` }; };
  const truongGc: Truong[] = [{ ten: "thuc_te", nhan: "Thực tế nợ (gọi khách, khách nói gì)", loai: "nhieu_dong", rong: true }, { ten: "phuong_an", nhan: "Phương án xử lý", loai: "nhieu_dong", rong: true }];
  const truong: Truong[] = [
    { ten: "trang_thai", nhan: "Trạng thái", loai: "chon", batBuoc: true, luaChon: Object.entries(TT).map(([gia_tri, v]) => ({ gia_tri, nhan: v.ten })) },
    { ten: "nguoi_phu_trach_id", nhan: "Người phụ trách", loai: "chon", luaChon: lcNv() },
    { ten: "hen_tra", nhan: "Hẹn trả (bắt buộc khi đã cam kết)", loai: "ngay" }, { ten: "ghi_chu", nhan: "Ghi chú (bắt buộc khi tranh chấp)", loai: "nhieu_dong", rong: true },
  ];
  return (
    <div>
      <TieuDeNoi quayLai={{ href: "/tai-chinh", nhan: "Tài chính" }} tieuDe="Công nợ khách hàng" phu={<>Hạn tất toán {han} ngày kể từ ngày hoá đơn (đang chờ xác nhận). Tuổi nợ tính từ ngày kế tiếp ngày đến hạn. Khách khiếu nại thì chuyển “tranh chấp”, không tự xoá hay giảm nợ.</>}>
        <Link href="/tai-chinh/cong-no-khach/phan-bo" className="h-10 rounded-nho border border-vien-dam px-4 text-[14px] font-medium leading-10 text-muc-2 hover:bg-giay-tram">Công nợ & phân bổ theo khách</Link>
        <NutXuatExcel loai="cong-no-khach" ten="công nợ khách hàng" />
      </TieuDeNoi>
      <p className="mb-2 text-[13.5px] font-semibold text-muc-1">Nhóm nợ theo quy định (1–4)</p>
      <HangChiSo muc={([1, 2, 3, 4] as NhomNo[]).map((n) => ({ nhan: TEN_NHOM_NO[n], so: tienVN(tongNhom(n)), ghiChu: `${demKhach(n)} khách · ${VIEC_NHOM_NO[n]}` }))} />
      <p className="mt-2 text-[13px] text-muc-3">Nhóm theo hoá đơn nặng nhất của khách. Mốc (ngày quá hạn) sửa ở bảng cấu hình: nhóm 2 từ {qd.mocNo.nhom2} ngày, nhóm 3 từ {qd.mocNo.nhom3} ngày, nhóm 4 từ {qd.mocNo.nhom4} ngày. {biKhoa} khách đang ở nhóm 3–4: khoá đặt lịch mới đang {qd.khoaLichNhom3 ? <b>BẬT</b> : "TẮT (chỉ cảnh báo trên hồ sơ khách)"}.</p>
      <p className="mb-2 mt-5 text-[13.5px] font-semibold text-muc-1">Tuổi nợ chi tiết</p>
      <HangChiSo muc={NHOM.map((n) => ({ nhan: n.ten, so: tienVN(tongTheo(n.ma)), ghiChu: n.chu }))} />
      {tranhChap.length > 0 && <p className="mt-3 text-[13.5px] text-canh-bao">{tranhChap.length} hoá đơn đang tranh chấp, tổng {tienVN(tranhChap.reduce((s, d) => s + Number(d.con_no), 0))} (không tính vào các nhóm trên).</p>}
      <p className="mb-2 mt-5 text-[13.5px] font-semibold text-muc-1">Đánh giá: dịch vụ đã dùng so với tiền đã trả</p>
      <HangChiSo muc={[tongDg("no_that"), tongDg("dang_toi"), tongDg("co_the_clear")]} />
      <p className="mt-2 text-[13px] text-muc-3">Tự tính theo thẻ: gói có thẻ thì đã dùng = thành tiền × buổi đã làm / tổng buổi; dòng khác tính là đã dùng hết. “Có thể clear” chỉ là gợi ý (khách chưa dùng quá tiền đã trả và lâu không quay lại quá 6 tháng, hoặc thẻ còn buổi đã thu hồi): Kế toán quyết, phần mềm không tự xoá nợ.</p>
      <div className="mt-6" />
      <Bang noi duLieu={dong} khoa={(r) => r.id} trong="Không có hoá đơn nào còn nợ."
        cot={[
          { nhan: "Hoá đơn", chinh: true, hienThi: (r) => <div><Link href={`/hoa-don/${r.id}`} className="text-nhan-dam hover:underline">{r.ma}</Link><div className="text-[12.5px] text-muc-3">{ngayVN(r.ngay_hd)}</div></div> },
          { nhan: "Khách", hienThi: (r) => (r.khach_id ? <Link href={`/khach-hang/${r.khach_id}`} className="text-nhan-dam hover:underline">{tenKhach.get(r.khach_id)?.ho_ten}</Link> : "Khách lẻ") },
          { nhan: "Còn nợ", phai: true, hienThi: (r) => <div>{tienVN(r.con_no)}<div className="text-[12.5px] text-muc-3">Tổng {tienVN(r.tong_phai_thu)}</div><div className="text-[12.5px] text-muc-3">Đã thu {tienVN(r.da_thu)}</div></div> },
          { nhan: "Đến hạn / tuổi nợ", hienThi: (r) => <div>{ngayVN(r.denHan)}<div className={`text-[12.5px] ${r.tuoi > 30 ? "text-canh-bao" : "text-muc-3"}`}>{r.tuoi === 0 ? "Chưa đến hạn" : `Quá ${r.tuoi} ngày · ${r.nhom.ten}`} · nhóm {r.nhom4}</div></div> },
          { nhan: "Đánh giá (dùng so với đã trả)", hienThi: (r) => (r.dg ? <div className="max-w-[360px]"><NhanTrangThai kieu={NHAN_DANH_GIA[r.dg.kieu].kieu}>{NHAN_DANH_GIA[r.dg.kieu].ten}</NhanTrangThai><div className="mt-1 text-[12.5px] text-muc-2">{r.dg.nhan}</div>{r.dg.chiTiet && <div className="text-[12.5px] text-muc-3">{r.dg.chiTiet}</div>}</div> : null) },
          { nhan: "Ghi chú kế toán", hienThi: (r) => <div className="max-w-[320px] text-[12.5px]">{r.gc?.thuc_te && <div className="whitespace-pre-line text-muc-2"><b>Thực tế:</b> {r.gc.thuc_te}</div>}{r.gc?.phuong_an && <div className="whitespace-pre-line text-muc-2"><b>Phương án:</b> {r.gc.phuong_an}</div>}{sua && <NutHop kieu="chu" nhan={r.gc ? "Sửa ghi chú" : "Thêm ghi chú"} tieuDe={`Ghi chú kế toán ${r.ma}`} truong={truongGc} action={capNhatGhiChuKt} an={{ hoa_don_id: r.id }} giaTri={{ thuc_te: r.gc?.thuc_te ?? "", phuong_an: r.gc?.phuong_an ?? "" }} />}</div> },
          { nhan: "Xử lý", hienThi: (r) => (r.xl ? <div><NhanTrangThai kieu={TT[r.xl.trang_thai].kieu}>{TT[r.xl.trang_thai].ten}</NhanTrangThai><div className="mt-1 text-[12.5px] text-muc-3">{r.xl.nguoi_phu_trach_id && `${tenNv.get(r.xl.nguoi_phu_trach_id)} · `}{r.xl.hen_tra && `hẹn ${ngayVN(r.xl.hen_tra)}`}</div>{r.xl.ghi_chu && <div className="text-[12.5px] text-muc-3">{r.xl.ghi_chu}</div>}</div> : <span className="text-[12.5px] text-muc-3">{r.nhom.chu}</span>) },
          { nhan: "", hienThi: (r) => (sua ? <NutHop kieu="chu" nhan="Cập nhật xử lý" tieuDe={`Xử lý nợ ${r.ma}`} truong={truong.map((t) => (t.ten === "nguoi_phu_trach_id" ? { ...t, luaChon: lcNv(r.xl?.nguoi_phu_trach_id) } : t))} action={capNhatXuLyNo} an={{ hoa_don_id: r.id }} giaTri={{ trang_thai: r.xl?.trang_thai ?? "dang_nhac", nguoi_phu_trach_id: r.xl?.nguoi_phu_trach_id ?? "", hen_tra: r.xl?.hen_tra ?? "", ghi_chu: r.xl?.ghi_chu ?? "" }} /> : null) },
        ]} />
    </div>
  );
}
