import { kiemQuyen } from "@/lib/auth";
import { docDanhGiaNo, NHAN_DANH_GIA } from "@/lib/cong-no-danh-gia";
import { chiDoanhSoCuaMinh, coQuyen, type Quyen } from "@/lib/quyen";
import { sdtTheoQuyen } from "@/lib/che-sdt";  // khach-dung-the: SĐT theo "khach.sdt" (rà soát 24/12/2026)
import { sb } from "@/lib/db";
import { congNgay, homNayHCM, ngayCuaIso } from "@/lib/dinh-dang";
import { khoangNgay } from "@/lib/bao-cao";
import { NHAN_NGUON, TRANG_THAI_KHACH } from "@/lib/khach";
import { docNoTheoHoaDon } from "@/lib/cong-no-hoa-don";
import { docHet, ngayXuat as ngay, phanHoiExcel, type BangXuat } from "@/lib/xuat-excel";
import { docCongNoPhanBo } from "@/lib/cong-no-phan-bo";
import { docKhoang } from "@/lib/api-msc-tinh";
import { docCongNoKhachDem } from "@/lib/api-msc-cong-no-doc";
import { congDongKy, locDongKy } from "@/lib/cong-no-phai-thu-ky";
import { congDongCoc, docTongHopCocDem, locDongCoc } from "@/lib/dat-coc-ky";
import { docNoCanNhac } from "@/lib/khach-no-den-han";
import { gomTheoNguoi, KET_QUA_GOI, NGUON_PHU_TRACH } from "@/lib/khach-no-den-han-tinh";
import { chuCanhBao, chuGiaoDich, chuThuHoaDon, nhomTuoiNo, tuoiNo, docCanhBaoCongNo, docChiTietCongNo, docThuTheoHoaDon, docNgay, docTongHopCongNo, laUuid, tongCoc, docNguonCoc, chuNguonCoc, dongNet, duNoNet, ketLuanNet, tomTatNet } from "@/lib/cong-no-the";
import { docLocDungThe, thamSoDiaChi, thamSoRpc } from "@/lib/khach-dung-the";
import { nhanHanThe } from "@/lib/danh-muc";
import { chuDoiTuongXuat, NHAN_LOAI, NHAN_VAI, TIEU_DE_NHAP, TIEU_DE_TEN_MUC } from "@/lib/hoa-hong-nhap";

/** Xuất Excel cho các màn báo cáo nằm ngoài trang Báo cáo: hoa hồng, quyết toán hoa hồng, công nợ khách, đối soát bán hàng, thống kê khách, báo cáo marketing, công nợ nhà cung cấp.
 *  Mỗi loại dùng ĐÚNG quyền của màn tương ứng (chặn ở máy chủ) và cùng nguồn số liệu với màn đó; người gắn chi nhánh chỉ xuất được chi nhánh của mình; mọi lần xuất ghi nhật ký. */
const QUYEN: Record<string, Quyen> = { "danh-muc": "danhmuc.xem", "hoa-hong": "baocao.tien", "ti-le-hoa-hong": "baocao.tien", "mau-ti-le-hoa-hong": "danhmuc.sua", "quyet-toan-hoa-hong": "luong.xem", "cong-no-khach": "baocao.tien", "cong-no-phan-bo": "baocao.tien", "cong-no-chi-tiet": "baocao.tien", "cong-no-tong-hop": "baocao.tien", "cong-no-canh-bao": "baocao.tien", "cong-no-phai-thu-ky": "baocao.tien", "dat-coc-ky": "baocao.tien", "khach-no-den-han": "baocao.tien", "doi-soat": "baocao.tien", "thong-ke-khach": "khach.xem", "marketing": "mkt.xem", "cong-no-ncc": "mua.xem", "khach-dung-the": "the.xem", "khach-gan-day": "khach.xuat" };
const CAN_TONG = new Set(["hoa-hong", "ti-le-hoa-hong", "cong-no-khach", "cong-no-phan-bo", "cong-no-chi-tiet", "cong-no-tong-hop", "cong-no-canh-bao", "cong-no-phai-thu-ky", "dat-coc-ky", "khach-no-den-han", "doi-soat"]);
const NGAY = /^\d{4}-\d{2}-\d{2}$/;
const THANG = /^\d{4}-(0[1-9]|1[0-2])$/;
const NHOM_NO = [{ ten: "Chưa đến hạn", den: 0 }, { ten: "1–7 ngày", den: 7 }, { ten: "8–15 ngày", den: 15 }, { ten: "16–30 ngày", den: 30 }, { ten: "31–60 ngày", den: 60 }, { ten: "Trên 60 ngày", den: 99999 }];
const TT_NO: Record<string, string> = { dang_nhac: "Đang nhắc", da_cam_ket: "Đã cam kết", tranh_chap: "Đang tranh chấp" };

export async function GET(req: Request) {
  const u = new URL(req.url);
  const loai = u.searchParams.get("loai") ?? "";
  const quyen = QUYEN[loai];
  if (!quyen) return new Response("Không có báo cáo này", { status: 404 });
  const nd = await kiemQuyen(quyen);
  if (!nd) return new Response("Không đủ quyền", { status: 403 });
  // Loại lộ doanh số tổng / giá vốn: cần thêm "baocao.tong" (12/12/2026).
  if (CAN_TONG.has(loai) && !coQuyen(nd, "baocao.tong")) return new Response("Không đủ quyền xem số tổng, giá vốn", { status: 403 });
  // Đối soát (giá vốn, chênh lệch): chỉ "gia_von.xem" (Chủ, rà soát 24/12/2026).
  if (loai === "doi-soat" && !coQuyen(nd, "gia_von.xem")) return new Response("Giá vốn chỉ Chủ được xem", { status: 403 });
  const db = sb();
  const bangs: BangXuat[] = [];
  const hom = homNayHCM();
  const ngayTham = (k: string) => { const v = u.searchParams.get(k); return v && NGAY.test(v) ? v : undefined; };
  let tenTep: string = loai;
  const chiTiet: Record<string, unknown> = { loai };

  if (loai === "hoa-hong") {
    const { tu, den } = khoangNgay(u.searchParams.get("tu") ?? undefined, u.searchParams.get("den") ?? undefined);
    const cn = nd.chiNhanhId ?? (u.searchParams.get("cn") || undefined);
    const [{ data }, { data: nv }] = await Promise.all([db.rpc("bc_nhan_vien", { p_tu: tu, p_den: den, p_cn: cn as string }), db.from("nhan_vien").select("id, ho_ten")]);
    const ten = new Map((nv ?? []).map((n) => [n.id, n.ho_ten]));
    const theo = new Map<string, Record<string, number | string>>();
    for (const r of data ?? []) { const g = theo.get(r.nhan_vien_id) ?? { ten: ten.get(r.nhan_vien_id) ?? "", ds: 0, hh: 0, phuc_vu: 0, tu_van: 0, ban: 0 }; g.ds = Number(g.ds) + Number(r.doanh_so); g.hh = Number(g.hh) + Number(r.hoa_hong); g[r.vai] = Number(g[r.vai] ?? 0) + Number(r.hoa_hong); theo.set(r.nhan_vien_id, g); }
    bangs.push({ ten: "Bảng hoa hồng", dong: [...theo.values()].sort((a, b) => Number(b.hh) - Number(a.hh)), cot: [{ nhan: "Nhân viên", khoa: "ten", rong: 34 }, { nhan: "Doanh số", khoa: "ds", tien: true }, { nhan: "Hoa hồng phục vụ", khoa: "phuc_vu", tien: true }, { nhan: "Hoa hồng tư vấn", khoa: "tu_van", tien: true }, { nhan: "Hoa hồng bán hàng", khoa: "ban", tien: true }, { nhan: "Hoa hồng", khoa: "hh", tien: true }] });
    tenTep = `hoa-hong-${tu}-${den}`; Object.assign(chiTiet, { tu, den, chi_nhanh_id: cn ?? null });
  } else if (loai === "ti-le-hoa-hong") {
    // Định dạng XUẤT = định dạng NHẬP (cột và chữ ghi như tệp mẫu): xuất ra, sửa trong Excel, nhập lại được. Mã mục ưu tiên mã, không có mã thì tên.
    const [tl0, { data: dv }, { data: sp }, { data: g }, { data: nv }] = await Promise.all([docHet((a, b) => db.from("hoa_hong_ti_le").select("*").order("id").range(a, b)), db.from("dich_vu").select("id, ma, ten"), db.from("san_pham").select("id, ma, ten"), db.from("goi_the").select("id, ma, ten"), db.from("nhan_vien").select("id, ho_ten, ma_nv")]);
    const tl = [...tl0].sort((x, y) => x.loai.localeCompare(y.loai) || x.vai.localeCompare(y.vai));
    const muc = new Map<string, { ma: string | null; ten: string }>([...(dv ?? []), ...(sp ?? []), ...(g ?? [])].map((x) => [x.id, x])), tenNv = new Map((nv ?? []).map((n) => [n.id, n]));
    bangs.push({ ten: "Tỉ lệ", dong: (tl ?? []).map((r) => ({ loai: NHAN_LOAI[r.loai] ?? r.loai, muc: r.muc_id ? muc.get(r.muc_id)?.ma || muc.get(r.muc_id)?.ten || "" : "", vai: NHAN_VAI[r.vai] ?? r.vai, ti_le: Number(r.ti_le), so_tien: Number(r.so_tien ?? 0), dt: chuDoiTuongXuat(r, tenNv), ten_muc: r.muc_id ? muc.get(r.muc_id)?.ten ?? "" : "Mặc định cả loại" })),
      cot: [{ nhan: TIEU_DE_NHAP[0], khoa: "loai", rong: 22 }, { nhan: TIEU_DE_NHAP[1], khoa: "muc", rong: 24 }, { nhan: TIEU_DE_NHAP[2], khoa: "vai", rong: 14 }, { nhan: TIEU_DE_NHAP[3], khoa: "ti_le", tp: true, rong: 12 }, { nhan: TIEU_DE_NHAP[4], khoa: "so_tien", tien: true, rong: 18 }, { nhan: TIEU_DE_NHAP[5], khoa: "dt", rong: 34 }, { nhan: TIEU_DE_TEN_MUC, khoa: "ten_muc", rong: 44 }] });
  } else if (loai === "mau-ti-le-hoa-hong") {
    // Tệp mẫu: sheet "Tỉ lệ" chỉ có dòng tiêu đề (điền vào đây), sheet "Ví dụ" để xem cách ghi (KHÔNG bị nhập), các sheet còn lại là danh sách mã để tra.
    const [{ data: dv }, { data: sp }, { data: g }, { data: nv }] = await Promise.all([db.from("dich_vu").select("ma, ten").eq("hoat_dong", true).order("ma"), db.from("san_pham").select("ma, ten").eq("hoat_dong", true).order("ma"), db.from("goi_the").select("ma, ten").eq("hoat_dong", true).order("ma"), db.from("nhan_vien").select("ma_nv, ho_ten, chuc_danh").eq("hoat_dong", true).order("ho_ten")]);
    const cotNhap = [{ nhan: TIEU_DE_NHAP[0], khoa: "loai", rong: 22 }, { nhan: TIEU_DE_NHAP[1], khoa: "muc", rong: 28 }, { nhan: TIEU_DE_NHAP[2], khoa: "vai", rong: 14 }, { nhan: TIEU_DE_NHAP[3], khoa: "ti_le", tp: true, rong: 12 }, { nhan: TIEU_DE_NHAP[4], khoa: "so_tien", tien: true, rong: 18 }, { nhan: TIEU_DE_NHAP[5], khoa: "dt", rong: 34 }];
    const ma = (ds: { ma: string | null; ten: string }[] | null) => (ds ?? []).map((x) => ({ ma: x.ma ?? "", ten: x.ten }));
    const cotMa = [{ nhan: "Mã", khoa: "ma", rong: 18 }, { nhan: "Tên", khoa: "ten", rong: 60 }];
    const vd = (d: { ma: string | null; ten: string } | undefined) => d?.ma || d?.ten || "";
    const nhomMau = [...new Set((nv ?? []).map((n) => n.chuc_danh?.trim()).filter(Boolean))][0] ?? "Điều dưỡng";
    bangs.push({ ten: "Tỉ lệ", dong: [], cot: cotNhap });
    bangs.push({ ten: "Ví dụ", dong: [
      { loai: "Dịch vụ", muc: "", vai: "Bán hàng", ti_le: 5, so_tien: 0, dt: "" },
      { loai: "Dịch vụ", muc: vd(dv?.[0]), vai: "Phục vụ", ti_le: 10, so_tien: 0, dt: "Mọi người" },
      { loai: "Dịch vụ", muc: vd(dv?.[0]), vai: "Tư vấn", ti_le: 3.5, so_tien: 0, dt: `Nhóm: ${nhomMau}` },
      { loai: "Sản phẩm", muc: vd(sp?.[0]), vai: "Bán hàng", ti_le: 0, so_tien: 20000, dt: `Nhân viên: ${nv?.[0]?.ma_nv || nv?.[0]?.ho_ten || ""}` },
      { loai: "Bán thẻ / liệu trình", muc: vd(g?.[0]), vai: "Giới thiệu", ti_le: 2, so_tien: 0, dt: "" },
    ], cot: cotNhap });
    bangs.push({ ten: "Mã dịch vụ", dong: ma(dv), cot: cotMa }, { ten: "Mã sản phẩm", dong: ma(sp), cot: cotMa }, { ten: "Mã gói thẻ", dong: ma(g), cot: cotMa });
    bangs.push({ ten: "Nhân viên và nhóm", dong: (nv ?? []).map((n) => ({ ma: n.ma_nv ?? "", ten: n.ho_ten, nhom: n.chuc_danh ? `Nhóm: ${n.chuc_danh.trim()}` : "" })), cot: [{ nhan: "Mã nhân viên", khoa: "ma", rong: 16 }, { nhan: "Họ tên", khoa: "ten", rong: 34 }, { nhan: "Ghi ở cột Đối tượng để áp cho cả nhóm", khoa: "nhom", rong: 44 }] });
    tenTep = "mau-nhap-ti-le-hoa-hong";
  } else if (loai === "quyet-toan-hoa-hong") {
    const macDinh = (() => { const [y, m] = hom.split("-").map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`; })();
    const t = u.searchParams.get("thang"), thang = t && THANG.test(t) ? t : macDinh;
    const [y, m] = thang.split("-").map(Number);
    const dau = `${thang}-01`, cuoi = congNgay(m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`, -1);
    const [{ data: live }, { data: nv }, { data: ky }] = await Promise.all([db.rpc("bc_nhan_vien", { p_tu: dau, p_den: cuoi, p_cn: nd.chiNhanhId ?? undefined }), db.from("nhan_vien").select("id, ho_ten, ma_nv"), db.from("ky_luong").select("id").eq("nam", y).eq("thang", m).maybeSingle()]);
    const { data: chot } = ky ? await db.from("bang_luong_dong").select("nhan_vien_id, hoa_hong").eq("ky_id", ky.id) : { data: [] as { nhan_vien_id: string; hoa_hong: number }[] };
    const ten = new Map((nv ?? []).map((n) => [n.id, `${n.ho_ten}${n.ma_nv ? ` (${n.ma_nv})` : ""}`]));
    const theo = new Map<string, { doanh: number; hh: number }>();
    for (const r of live ?? []) { const x = theo.get(r.nhan_vien_id) ?? { doanh: 0, hh: 0 }; x.doanh += Number(r.doanh_so); x.hh += Number(r.hoa_hong); theo.set(r.nhan_vien_id, x); }
    const daChot = new Map((chot ?? []).map((c) => [c.nhan_vien_id, Number(c.hoa_hong)]));
    const dong = [...new Set([...theo.keys(), ...(ky ? daChot.keys() : [])])].map((id) => ({ ten: ten.get(id) ?? "", doanh: theo.get(id)?.doanh ?? 0, hh: theo.get(id)?.hh ?? 0, chot: ky ? daChot.get(id) ?? 0 : "", lech: ky ? (theo.get(id)?.hh ?? 0) - (daChot.get(id) ?? 0) : "" })).sort((a, b) => b.hh - a.hh);
    bangs.push({ ten: `Quyết toán ${String(m).padStart(2, "0")}-${y}`, dong, cot: [{ nhan: "Nhân viên", khoa: "ten", rong: 34 }, { nhan: "Doanh số", khoa: "doanh", tien: true }, { nhan: "Hoa hồng hiện tại", khoa: "hh", tien: true }, { nhan: "Đã chốt trong lương", khoa: "chot", tien: true }, { nhan: "Lệch", khoa: "lech", tien: true }] });
    tenTep = `quyet-toan-hoa-hong-${thang}`; chiTiet.thang = thang;
  } else if (loai === "cong-no-khach") {
    const [{ data: xl }, { data: ch }, { data: nv }, { data: gcs }] = await Promise.all([db.from("cong_no_khach_xu_ly").select("*"), db.from("cau_hinh").select("gia_tri").eq("khoa", "no_khach.han_ngay").maybeSingle(), db.from("nhan_vien").select("id, ho_ten"), db.from("cong_no_ghi_chu_kt").select("*")]);
    const hd = await docHet((a, b) => { let q = db.from("hoa_don").select("id, ma, khach_id, ngay_hd, con_no, tong_phai_thu, da_thu").eq("trang_thai", "hoan_thanh").gt("con_no", 0).order("ngay_hd").order("id"); if (nd.chiNhanhId) q = q.eq("chi_nhanh_id", nd.chiNhanhId); return q.range(a, b); });
    const ids = [...new Set(hd.map((h) => h.khach_id).filter(Boolean))] as string[];
    const ks: { id: string; ho_ten: string }[] = [];
    for (let i = 0; i < ids.length; i += 300) ks.push(...((await db.from("khach_hang").select("id, ho_ten").in("id", ids.slice(i, i + 300))).data ?? []));
    const khach = new Map(ks.map((k) => [k.id, k.ho_ten])), xuLy = new Map((xl ?? []).map((x) => [x.hoa_don_id, x])), ten = new Map((nv ?? []).map((n) => [n.id, n.ho_ten]));
    const han = Number(ch?.gia_tri ?? 20);
    const danhGia = await docDanhGiaNo(db, hd), ghiChuKt = new Map((gcs ?? []).map((g) => [g.hoa_don_id, g]));
    const dong = hd.map((h) => {
      const denHan = congNgay(h.ngay_hd, han), tuoi = hom > denHan ? Math.round((new Date(`${hom}T00:00:00Z`).getTime() - new Date(`${denHan}T00:00:00Z`).getTime()) / 86400000) : 0;
      const nhom = tuoi === 0 ? NHOM_NO[0] : NHOM_NO.find((n, i) => i > 0 && tuoi <= n.den) ?? NHOM_NO[5];
      const x = xuLy.get(h.id);
      return { ma: h.ma, ngay: ngay(h.ngay_hd), khach: h.khach_id ? khach.get(h.khach_id) ?? "" : "Khách lẻ", tong: Number(h.tong_phai_thu), no: Number(h.con_no), denHan: ngay(denHan), tuoi, nhom: nhom.ten, tt: x ? TT_NO[x.trang_thai] ?? x.trang_thai : "", nguoi: x?.nguoi_phu_trach_id ? ten.get(x.nguoi_phu_trach_id) ?? "" : "", hen: ngay(x?.hen_tra), gc: x?.ghi_chu ?? "",
        thu: Number(h.da_thu), dung: danhGia.get(h.id)?.dung ?? "", dg: danhGia.has(h.id) ? NHAN_DANH_GIA[danhGia.get(h.id)!.kieu].ten : "", dgct: [danhGia.get(h.id)?.nhan, danhGia.get(h.id)?.chiTiet].filter(Boolean).join(" "), tt_kt: ghiChuKt.get(h.id)?.thuc_te ?? "", pa_kt: ghiChuKt.get(h.id)?.phuong_an ?? "" };
    }).sort((a, b) => b.tuoi - a.tuoi);
    bangs.push({ ten: "Công nợ khách hàng", dong, cot: [{ nhan: "Hoá đơn", khoa: "ma", rong: 16 }, { nhan: "Ngày", khoa: "ngay", rong: 12 }, { nhan: "Khách", khoa: "khach", rong: 28 }, { nhan: "Tổng phải thu", khoa: "tong", tien: true }, { nhan: "Đã thu", khoa: "thu", tien: true }, { nhan: "Còn nợ", khoa: "no", tien: true },
      { nhan: "Đến hạn", khoa: "denHan", rong: 12 }, { nhan: "Tuổi nợ (ngày)", khoa: "tuoi", so: true }, { nhan: "Nhóm tuổi nợ", khoa: "nhom", rong: 16 }, { nhan: "Trạng thái xử lý", khoa: "tt", rong: 18 }, { nhan: "Người phụ trách", khoa: "nguoi", rong: 22 }, { nhan: "Hẹn trả", khoa: "hen", rong: 12 }, { nhan: "Ghi chú", khoa: "gc", rong: 40 },
      { nhan: "Đã dùng (ước tính)", khoa: "dung", tien: true, boTrong: true }, { nhan: "Đánh giá", khoa: "dg", rong: 26 }, { nhan: "Chi tiết đánh giá (dùng so với đã trả, thẻ)", khoa: "dgct", rong: 70 }, { nhan: "Thực tế nợ (Kế toán)", khoa: "tt_kt", rong: 40 }, { nhan: "Phương án xử lý (Kế toán)", khoa: "pa_kt", rong: 40 }] });
    tenTep = `cong-no-khach-${hom}`;
  } else if (loai === "cong-no-phan-bo") {
    const q = (u.searchParams.get("q") ?? "").trim().slice(0, 80), locPb = u.searchParams.get("loc") ?? undefined;
    const kq = await docCongNoPhanBo(db, { cn: nd.chiNhanhId ?? (u.searchParams.get("cn") || null), q, loc: locPb, gioiHan: 20000 });
    const dong = kq.dong.map((r) => ({ ma: r.ma ?? "", ten: r.ho_ten, so_hd: r.so_hd, tong: r.tong_don, thu: r.da_thu, xoa: r.xoa_no, no: r.con_no, buoi: r.buoi_da_lam, con: r.buoi_con, pb: r.da_phan_bo, chua: r.chua_phan_bo, het: r.het_han, tien: r.du_the_tien, kgh: r.the_khong_gh }));
    bangs.push({ ten: "Công nợ & phân bổ", dong, cot: [{ nhan: "Mã khách", khoa: "ma", rong: 16 }, { nhan: "Khách", khoa: "ten", rong: 28 }, { nhan: "Số hoá đơn", khoa: "so_hd", so: true }, { nhan: "Tổng đơn", khoa: "tong", tien: true }, { nhan: "Đã thu", khoa: "thu", tien: true }, { nhan: "Đã xoá nợ", khoa: "xoa", tien: true }, { nhan: "Còn nợ", khoa: "no", tien: true },
      { nhan: "Buổi đã làm", khoa: "buoi", so: true }, { nhan: "Buổi còn", khoa: "con", so: true }, { nhan: "Doanh thu đã phân bổ", khoa: "pb", tien: true }, { nhan: "Doanh thu chưa phân bổ", khoa: "chua", tien: true }, { nhan: "Thẻ hết hạn/khoá còn buổi", khoa: "het", tien: true }, { nhan: "Số dư thẻ tiền", khoa: "tien", tien: true }, { nhan: "Thẻ không giới hạn", khoa: "kgh", so: true }] });
    tenTep = `cong-no-phan-bo-${hom}`; chiTiet.q = q; chiTiet.loc = locPb;
  } else if (loai === "cong-no-chi-tiet") {
    const khach = u.searchParams.get("khach"), tu = docNgay(u.searchParams.get("tu")), den = docNgay(u.searchParams.get("den"));
    if (!laUuid(khach)) return new Response("Thiếu khách", { status: 400 });
    const kq = await docChiTietCongNo(db, khach, { cn: nd.chiNhanhId ?? (laUuid(u.searchParams.get("cn")) ? u.searchParams.get("cn") : null), tu, den });
    const thuHd = await docThuTheoHoaDon(db, kq.the.map((t) => t.hoa_don_id ?? ""), den);
    const tron = (v: number | null) => (v == null ? "" : Math.round(v));
    const lieuTrinh: Record<string, unknown>[] = kq.the.map((t) => ({ ngay: ngay(t.ngay_cap), ten: t.ten ?? "", ma: t.ma ?? "", hd: t.hoa_don_ma ?? "", c: tron(t.c), d: tron(t.d), e: tron(t.e), f: t.f, g: tron(t.g), h: t.h, i: tron(t.i), j: t.j, k: tron(t.k), canh: t.tach ? chuCanhBao(t) : "Không tách được tiền theo thẻ", thu: chuThuHoaDon(thuHd.get(t.hoa_don_id ?? "")), gd: (thuHd.get(t.hoa_don_id ?? "")?.gd ?? []).map(chuGiaoDich).join("; "), tuoi: (() => { const n = (t.e ?? 0) >= 1 ? tuoiNo(t.ngay_cap, kq.den) : null; return n == null ? "" : `${n} ngày (${nhomTuoiNo(n)})`; })() }));
    if (Math.abs(kq.no_khac) >= 1) lieuTrinh.push({ ten: "Nợ không gắn được vào thẻ", e: kq.no_khac });
    const cong = (f: (t: (typeof kq.the)[number]) => number | null) => Math.round(kq.the.filter((t) => t.tach).reduce((s, t) => s + (f(t) ?? 0), 0));
    lieuTrinh.push({ ten: "Tổng", c: cong((t) => t.c), d: cong((t) => t.d), e: kq.con_no, i: cong((t) => t.i), k: cong((t) => t.k) });
    const xemCt = u.searchParams.get("xem");
    if (xemCt !== "coc") bangs.push({ ten: "Công nợ liệu trình", dong: lieuTrinh, cot: [{ nhan: "Ngày", khoa: "ngay", rong: 12 }, { nhan: "Gói / diễn giải", khoa: "ten", rong: 44 }, { nhan: "Mã thẻ", khoa: "ma", rong: 14 }, { nhan: "Hoá đơn", khoa: "hd", rong: 14 }, { nhan: "Phải thu (giá trị gói)", khoa: "c", tien: true }, { nhan: "Đã thu", khoa: "d", tien: true }, { nhan: "Diễn giải thu (tiền / trừ cọc)", khoa: "thu", rong: 48 }, { nhan: "Ngày thu từng lần", khoa: "gd", rong: 52 }, { nhan: "Còn phải thu", khoa: "e", tien: true }, { nhan: "Tuổi nợ", khoa: "tuoi", rong: 22 }, { nhan: "Buổi mua", khoa: "f", so: true }, { nhan: "Giá trị 1 buổi", khoa: "g", tien: true }, { nhan: "Buổi đã làm", khoa: "h", so: true }, { nhan: "Giá trị đã làm", khoa: "i", tien: true }, { nhan: "Buổi còn", khoa: "j", so: true }, { nhan: "Giá trị buổi còn", khoa: "k", tien: true }, { nhan: "Cảnh báo", khoa: "canh", rong: 52 }] });
    const coc = tongCoc(kq.coc);
    if (xemCt !== "cong-no") bangs.push({ ten: "Tiền đặt cọc", dong: [{ ten: "Số dư đầu", dat: kq.coc.dau_ky }, ...coc.dong.map((x) => ({ ngay: ngay(x.ngay), ten: x.dienGiai, dat: x.dat || "", tru: x.tru || "", dc: x.dc || "" })), { ten: "Tổng", dat: kq.coc.dau_ky + coc.dat, tru: coc.tru, dc: coc.dc }, { ten: "Còn lại", dat: coc.con }],
      cot: [{ nhan: "Ngày", khoa: "ngay", rong: 12 }, { nhan: "Diễn giải", khoa: "ten", rong: 52 }, { nhan: "Tiền đặt cọc", khoa: "dat", tien: true }, { nhan: "Tiền trừ cọc", khoa: "tru", tien: true }, { nhan: "Điều chỉnh", khoa: "dc", tien: true }] });
    tenTep = `${xemCt === "coc" ? "dat-coc" : xemCt === "ca" ? "cong-no-dat-coc" : "cong-no"}-chi-tiet-${kq.khach?.ma ?? "khach"}-${kq.den}`; Object.assign(chiTiet, { khach, tu, den: kq.den });
  } else if (loai === "cong-no-tong-hop") {
    const tu = docNgay(u.searchParams.get("tu")), den = docNgay(u.searchParams.get("den"));
    const kq = await docTongHopCongNo(db, { cn: nd.chiNhanhId ?? (laUuid(u.searchParams.get("cn")) ? u.searchParams.get("cn") : null), tu, den });
    const xemTh = u.searchParams.get("xem");
    const cotTh: BangXuat["cot"] = [{ nhan: "Mã khách", khoa: "ma", rong: 16 }, { nhan: "Khách", khoa: "ho_ten", rong: 28 }, { nhan: "Phải thu (giá trị gói)", khoa: "c", tien: true }, { nhan: "Đã thu", khoa: "d", tien: true }, { nhan: "Đã xoá nợ", khoa: "xoa", tien: true }, { nhan: "Còn phải thu (gói)", khoa: "e", tien: true }, { nhan: "Nợ ngoài thẻ", khoa: "no_khac", tien: true }, { nhan: "Tổng còn phải thu", khoa: "con_no", tien: true }, { nhan: "Giá trị đã làm", khoa: "i", tien: true }, { nhan: "Giá trị buổi còn", khoa: "k", tien: true }, { nhan: "Cọc đầu kỳ", khoa: "coc_dau", tien: true }, { nhan: "Đặt cọc", khoa: "coc_dat", tien: true }, { nhan: "Trừ cọc", khoa: "coc_tru", tien: true }, { nhan: "Điều chỉnh cọc", khoa: "coc_dc", tien: true }, { nhan: "Cọc còn lại", khoa: "coc_con", tien: true }];
    const laCoc = (k: string) => k.startsWith("coc_");
    let dongTh: Record<string, unknown>[] = xemTh === "coc" ? kq.dong.filter((r) => r.coc_dau || r.coc_dat || r.coc_tru || r.coc_dc || r.coc_con) : xemTh === "net" ? dongNet(kq.dong).map((r) => ({ ...r, net: duNoNet(r), ket_luan: ketLuanNet(r) })) : kq.dong;
    let cotNo: BangXuat["cot"] = [];
    if (xemTh === "coc" || xemTh === "net") {
      // Chị Dung 17/12 15:55: ghi rõ cọc ngày nào, hình thức gì, hoá đơn gốc (thẻ 0đ = không thu tiền).
      const nguon = await docNguonCoc(db, nd.chiNhanhId ?? (laUuid(u.searchParams.get("cn")) ? u.searchParams.get("cn") : null));
      dongTh = dongTh.map((r) => ({ ...r, nguon_coc: (nguon.get(String(r.khach_id)) ?? []).map(chuNguonCoc).join("; ") }));
      cotNo = [{ nhan: "Ngày cọc · hình thức · hoá đơn gốc", khoa: "nguon_coc", rong: 80 }];
    }
    if (xemTh !== "coc") {
      // Chị Dung 17/12 14:46: tuổi nợ, đánh giá, ghi chú kế toán, xử lý theo từng hoá đơn còn nợ của khách (số hiện tại).
      const { dong: noHd } = await docNoTheoHoaDon(db, nd.chiNhanhId ?? (laUuid(u.searchParams.get("cn")) ? u.searchParams.get("cn") : null));
      const nvTen = new Map(((await db.from("nhan_vien").select("id, ho_ten")).data ?? []).map((n) => [n.id, n.ho_ten]));
      const theoK = new Map<string, typeof noHd>();
      for (const h of noHd) if (h.khach_id) theoK.set(h.khach_id, [...(theoK.get(h.khach_id) ?? []), h]);
      const noi = (l: typeof noHd, f: (h: (typeof noHd)[number]) => string) => l.map((h) => { const v = f(h); return v ? (l.length > 1 ? `${h.ma}: ${v}` : v) : ""; }).filter(Boolean).join("; ");
      dongTh = dongTh.map((r) => { const l = theoK.get(String(r.khach_id)) ?? []; return { ...r,
        tuoi_no: noi(l, (h) => `đến hạn ${ngay(h.denHan)}, ${h.tuoi === 0 ? "chưa đến hạn" : `quá ${h.tuoi} ngày (${h.nhom.ten})`}, nhóm ${h.nhom4}`),
        dg: noi(l, (h) => (h.dg ? `${NHAN_DANH_GIA[h.dg.kieu].ten}: ${[h.dg.nhan, h.dg.chiTiet].filter(Boolean).join(" ")}` : "")),
        gc_kt: noi(l, (h) => [h.gc?.thuc_te && `Thực tế: ${h.gc.thuc_te}`, h.gc?.phuong_an && `Phương án: ${h.gc.phuong_an}`].filter(Boolean).join(" · ")),
        xl: noi(l, (h) => (h.xl ? [TT_NO[h.xl.trang_thai] ?? h.xl.trang_thai, h.xl.nguoi_phu_trach_id && nvTen.get(h.xl.nguoi_phu_trach_id), h.xl.hen_tra && `hẹn ${ngay(h.xl.hen_tra)}`, h.xl.ghi_chu].filter(Boolean).join(", ") : h.nhom.chu)) }; });
      cotNo = [{ nhan: "Đến hạn / tuổi nợ", khoa: "tuoi_no", rong: 44 }, { nhan: "Đánh giá (dùng so với đã trả)", khoa: "dg", rong: 60 }, { nhan: "Ghi chú kế toán", khoa: "gc_kt", rong: 50 }, { nhan: "Xử lý", khoa: "xl", rong: 40 }];
    }
    if (xemTh === "net") {
      // Chị Dung 17/12 16:25: theo form "Tong_hop_coc_no_net_tung_khach" — sheet Tóm tắt + sheet Từng khách.
      const tt = tomTatNet(kq.dong);
      bangs.push({ ten: "Tóm tắt", cot: [{ nhan: "Chỉ tiêu", khoa: "ten", rong: 46 }, { nhan: "Số khách", khoa: "so_khach", so: true }, { nhan: "Cọc còn lại", khoa: "coc", tien: true }, { nhan: "Tổng nợ", khoa: "no", tien: true }, { nhan: "Dư nợ net", khoa: "net", tien: true }], dong: [
        { ten: "1. Tổng cọc còn lại (khách đang gửi cọc)", so_khach: tt.coKhachCoc, coc: tt.coc },
        { ten: "2. Tổng nợ phải thu (gói + ngoài thẻ)", so_khach: tt.coKhachNo, no: tt.no },
        { ten: "3. DƯ NỢ NET toàn công ty (2 − 1)", so_khach: tt.soKhach, net: tt.net },
        { ten: "" }, { ten: "Phân loại theo từng khách" },
        ...tt.nhom, { ten: "Cộng", so_khach: tt.soKhach, coc: tt.coc, no: tt.no, net: tt.net },
        { ten: "" },
        { ten: "Cách đọc: Dư nợ net = Tổng nợ − Cọc còn lại. Dương: khách còn nợ ròng. Âm: công ty đang giữ tiền cọc lớn hơn nợ." },
        { ten: "Khách vừa có cọc vừa có nợ: Ban giám đốc / Kế toán trưởng xác nhận trước khi cấn trừ cọc vào nợ trên sổ." },
        { ten: "Cọc còn lại = Cọc đầu kỳ + Đặt cọc − Trừ cọc + Điều chỉnh. Tổng nợ = Còn phải thu (gói) + Nợ ngoài thẻ." },
      ] });
      bangs.push({ ten: "Từng khách", dong: [...dongTh.map((r, i) => ({ ...r, stt: i + 1 })), { ho_ten: "Tổng", ...Object.fromEntries(["coc_dau", "coc_dat", "coc_tru", "coc_dc", "coc_con", "e", "no_khac", "con_no", "net"].map((k) => [k, dongTh.reduce((t, r) => t + Number(r[k] ?? 0), 0)])) }], cot: [
        { nhan: "STT", khoa: "stt", so: true, rong: 6 }, { nhan: "Mã khách", khoa: "ma", rong: 16 }, { nhan: "Khách", khoa: "ho_ten", rong: 28 },
        { nhan: "Cọc đầu kỳ", khoa: "coc_dau", tien: true }, { nhan: "Đặt cọc trong kỳ", khoa: "coc_dat", tien: true }, { nhan: "Trừ cọc trong kỳ", khoa: "coc_tru", tien: true }, { nhan: "Điều chỉnh cọc", khoa: "coc_dc", tien: true }, { nhan: "CỌC CÒN LẠI", khoa: "coc_con", tien: true },
        { nhan: "Còn phải thu (gói)", khoa: "e", tien: true }, { nhan: "Nợ ngoài thẻ", khoa: "no_khac", tien: true }, { nhan: "TỔNG NỢ", khoa: "con_no", tien: true }, { nhan: "DƯ NỢ NET (Nợ − Cọc)", khoa: "net", tien: true }, { nhan: "Kết luận", khoa: "ket_luan", rong: 26 },
        ...cotNo.filter((c) => c.khoa !== "nguon_coc"), { nhan: "Chi tiết cọc (ngày · hình thức · hoá đơn gốc)", khoa: "nguon_coc", rong: 80 },
      ] });
      tenTep = `coc-no-net-${kq.den}`; Object.assign(chiTiet, { tu, den: kq.den, xem: "net" });
    } else {
    bangs.push({ ten: xemTh === "coc" ? "Tổng hợp đặt cọc" : "Tổng hợp công nợ", dong: [...dongTh, { ...kq.tong, ho_ten: "Tổng" }],
      cot: xemTh === "coc" ? [...cotTh.filter((c) => !c.tien || laCoc(c.khoa)), ...cotNo] : [...(xemTh === "cong-no" ? cotTh.filter((c) => !laCoc(c.khoa)) : cotTh), ...cotNo] });
    tenTep = `${xemTh === "coc" ? "dat-coc" : "cong-no"}-tong-hop-${kq.den}`; Object.assign(chiTiet, { tu, den: kq.den });
    }
  } else if (loai === "cong-no-phai-thu-ky") {
    // Màn Công nợ phải thu theo kỳ (29/12/2026): cùng hàm cổng /api/msc/cong-no-khach, toàn bộ chi nhánh nên tài khoản gắn chi nhánh không xuất được.
    if (nd.chiNhanhId) return new Response("Báo cáo toàn bộ chi nhánh, tài khoản gắn chi nhánh không xuất được", { status: 403 });
    const kh = docKhoang(u.searchParams.get("tu"), u.searchParams.get("den"), hom);
    if (!kh.ok) return new Response(kh.loi, { status: 400 });
    const q = (u.searchParams.get("q") ?? "").trim().slice(0, 80);
    const kq = await docCongNoKhachDem(kh.tu, kh.den, hom);
    const loc = locDongKy(kq.dong, q), c = congDongKy(loc);
    bangs.push({ ten: "Công nợ phải thu theo kỳ", dong: [...loc.map((r) => ({ ...r, ma: r.ma_kh ?? "" })), { ten: "TỔNG", ...c }],
      cot: [{ nhan: "Mã khách", khoa: "ma", rong: 16 }, { nhan: "Khách", khoa: "ten", rong: 32 }, { nhan: "Đầu kỳ", khoa: "dau_ky", tien: true }, { nhan: "Tăng", khoa: "tang", tien: true }, { nhan: "Giảm", khoa: "giam", tien: true }, { nhan: "Cuối kỳ", khoa: "cuoi_ky", tien: true }] });
    tenTep = `cong-no-phai-thu-ky-${kh.tu}-${kh.den}`; Object.assign(chiTiet, { tu: kh.tu, den: kh.den, q: q || null });
  } else if (loai === "dat-coc-ky") {
    // Màn Đặt cọc theo kỳ (29/12/2026): cùng hàm màn Đặt cọc tổng hợp (cong_no_tong_hop), tài khoản gắn chi nhánh chỉ xuất chi nhánh của mình.
    const kh = docKhoang(u.searchParams.get("tu"), u.searchParams.get("den"), hom);
    if (!kh.ok) return new Response(kh.loi, { status: 400 });
    const q = (u.searchParams.get("q") ?? "").trim().slice(0, 80);
    const cnCoc = nd.chiNhanhId ?? (laUuid(u.searchParams.get("cn")) ? u.searchParams.get("cn") : null);
    const kq = await docTongHopCocDem(cnCoc ?? "", kh.tu, kh.den, hom);
    const loc = locDongCoc(kq.dong, q), c = congDongCoc(loc);
    bangs.push({ ten: "Đặt cọc theo kỳ", dong: [...loc, { ho_ten: "TỔNG", ...c }],
      cot: [{ nhan: "Mã khách", khoa: "ma", rong: 16 }, { nhan: "Khách", khoa: "ho_ten", rong: 32 }, { nhan: "Cọc đầu kỳ", khoa: "coc_dau", tien: true }, { nhan: "Đặt cọc", khoa: "coc_dat", tien: true }, { nhan: "Trừ cọc", khoa: "coc_tru", tien: true }, { nhan: "Điều chỉnh", khoa: "coc_dc", tien: true }, { nhan: "Cọc cuối kỳ", khoa: "coc_con", tien: true }] });
    tenTep = `dat-coc-ky-${kh.tu}-${kh.den}`; Object.assign(chiTiet, { tu: kh.tu, den: kh.den, q: q || null, cn: cnCoc });
  } else if (loai === "khach-no-den-han") {
    // Màn Khách nợ đến hạn theo tư vấn (29/12/2026): cùng hàm no_den_han của màn; tài khoản gắn chi nhánh chỉ xuất chi nhánh của mình. Không có giá vốn / lãi.
    const cnNo = nd.chiNhanhId ?? (laUuid(u.searchParams.get("cn")) ? u.searchParams.get("cn") : null);
    const nvLoc = u.searchParams.get("nv"), chua = nvLoc === "chua", nvId = laUuid(nvLoc) ? nvLoc : null;
    const [{ ds, daGoiTuanNay, tuTuan }, { data: nvs }] = await Promise.all([docNoCanNhac(db, cnNo), db.from("nhan_vien").select("id, ho_ten")]);
    const tenNv = new Map((nvs ?? []).map((n) => [n.id, n.ho_ten as string]));
    const nhomNo = gomTheoNguoi(ds, daGoiTuanNay);
    bangs.push({ ten: "Theo người phụ trách", dong: nhomNo.map((g) => ({ nguoi: g.phu_trach_id ? tenNv.get(g.phu_trach_id) ?? "" : "Chưa có người phụ trách", so_khach: g.so_khach, tong: g.tong, goi: `${g.khach_da_goi}/${g.so_khach}`, hen: g.ngay_hen.map((d) => ngay(d)).join(", ") })),
      cot: [{ nhan: "Người phụ trách", khoa: "nguoi", rong: 28 }, { nhan: "Số khách đến hạn", khoa: "so_khach", so: true }, { nhan: "Tiền đến hạn", khoa: "tong", tien: true }, { nhan: `Khách đã gọi từ ${ngay(tuTuan)}`, khoa: "goi", rong: 18 }, { nhan: "Ngày hẹn trả", khoa: "hen", rong: 40 }] });
    const ct = ds.filter((d) => (d.den_han || d.hen_tra) && (chua ? !d.phu_trach_id : nvId ? d.phu_trach_id === nvId : true));
    bangs.push({ ten: "Chi tiết", dong: ct.map((d) => ({ nguoi: d.phu_trach_id ? tenNv.get(d.phu_trach_id) ?? "" : "Chưa có", nguon: d.nguon ? NGUON_PHU_TRACH[d.nguon] ?? d.nguon : "", ma_kh: d.khach?.ma ?? "", khach: d.khach?.ho_ten ?? "", dt: sdtTheoQuyen(nd, d.khach?.dien_thoai), hd: d.ma, goi: d.goi, no: d.con_no, mua: ngay(d.ngay_hd), qua: d.den_han ? d.qua_ngay : 0, den_han: d.den_han ? "Đến hạn" : "Đã hẹn, chưa tới ngày", hen: ngay(d.hen_tra),
      lan: d.lanCuoi ? `${KET_QUA_GOI[d.lanCuoi.ket_qua] ?? d.lanCuoi.ket_qua} (${ngay(ngayCuaIso(d.lanCuoi.luc))})${d.lanCuoi.ghi_chu ? `: ${d.lanCuoi.ghi_chu}` : ""}` : "Chưa gọi" })),
      cot: [{ nhan: "Người phụ trách", khoa: "nguoi", rong: 24 }, { nhan: "Nguồn phụ trách", khoa: "nguon", rong: 18 }, { nhan: "Mã khách", khoa: "ma_kh", rong: 14 }, { nhan: "Khách", khoa: "khach", rong: 26 }, { nhan: "Điện thoại", khoa: "dt", rong: 14 }, { nhan: "Hoá đơn", khoa: "hd", rong: 14 }, { nhan: "Gói", khoa: "goi", rong: 36 }, { nhan: "Còn nợ", khoa: "no", tien: true }, { nhan: "Ngày mua", khoa: "mua", rong: 12 }, { nhan: "Quá hạn (ngày)", khoa: "qua", so: true }, { nhan: "Tình trạng", khoa: "den_han", rong: 20 }, { nhan: "Hẹn trả", khoa: "hen", rong: 12 }, { nhan: "Lần gọi gần nhất", khoa: "lan", rong: 44 }] });
    tenTep = `khach-no-den-han-${hom}`; Object.assign(chiTiet, { cn: cnNo, nv: nvLoc || null });
  } else if (loai === "cong-no-canh-bao") {
    const ds = await docCanhBaoCongNo(db, nd.chiNhanhId ?? (laUuid(u.searchParams.get("cn")) ? u.searchParams.get("cn") : null));
    bangs.push({ ten: "Cần thu thêm", dong: ds.map((r) => ({ ngay: ngay(r.the.ngay_cap), nguon: r.tu_salonhero ? "SalonHero" : "AMIA OS", cn: r.chi_nhanh ?? "", ma: r.khach_ma ?? "", khach: r.ho_ten, goi: r.the.ten ?? "", the: r.the.ma ?? "", hd: r.the.hoa_don_ma ?? "", f: r.the.f, h: r.the.h, no: Math.round(r.the.e_dong ?? 0), canh: chuCanhBao(r.the), soat: "" })),
      cot: [{ nhan: "Ngày mua", khoa: "ngay", rong: 12 }, { nhan: "Nguồn đơn", khoa: "nguon", rong: 12 }, { nhan: "Chi nhánh", khoa: "cn", rong: 18 }, { nhan: "Mã khách", khoa: "ma", rong: 16 }, { nhan: "Khách", khoa: "khach", rong: 28 }, { nhan: "Gói", khoa: "goi", rong: 40 }, { nhan: "Mã thẻ", khoa: "the", rong: 14 }, { nhan: "Hoá đơn", khoa: "hd", rong: 14 }, { nhan: "Buổi mua", khoa: "f", so: true }, { nhan: "Buổi đã làm", khoa: "h", so: true }, { nhan: "Còn nợ của món", khoa: "no", tien: true }, { nhan: "Cảnh báo", khoa: "canh", rong: 52 }, { nhan: "Kế toán soát (đúng / sai)", khoa: "soat", rong: 28 }] });
    tenTep = `cong-no-canh-bao-${hom}`;
  } else if (loai === "doi-soat") {
    const den = ngayTham("den") ?? hom, tu = ngayTham("tu") ?? congNgay(den, -29);
    const { data } = await db.rpc("bc_doi_soat_san_pham", { p_tu: tu, p_den: den, p_cn: nd.chiNhanhId ?? undefined });
    bangs.push({ ten: "Đối soát bán hàng", dong: (data ?? []).map((r) => ({ ...r, sl_ban: Number(r.sl_ban), doanh_thu: Number(r.doanh_thu), sl_huy: Number(r.sl_huy), sl_xuat_kho: Number(r.sl_xuat_kho), gia_von: Number(r.gia_von), chenh_lech: Number(r.chenh_lech) })), cot: [{ nhan: "Mã", khoa: "ma", rong: 14 }, { nhan: "Sản phẩm", khoa: "ten", rong: 40 }, { nhan: "Đơn vị", khoa: "don_vi", rong: 10 }, { nhan: "Bán", khoa: "sl_ban", so: true }, { nhan: "Doanh thu", khoa: "doanh_thu", tien: true }, { nhan: "Đã huỷ", khoa: "sl_huy", so: true }, { nhan: "Xuất kho", khoa: "sl_xuat_kho", so: true }, { nhan: "Giá vốn", khoa: "gia_von", tien: true }, { nhan: "Chênh lệch", khoa: "chenh_lech", so: true }] });
    tenTep = `doi-soat-${tu}-${den}`; Object.assign(chiTiet, { tu, den });
  } else if (loai === "thong-ke-khach") {
    const [{ data }, { data: cns }] = await Promise.all([db.rpc("thong_ke_khach"), db.from("chi_nhanh").select("id, ten")]);
    const t = (data ?? {}) as unknown as Record<string, Record<string, number> | { ten: string; so: number }[] | { thang: string; so: number }[] | number>;
    const tenCn = new Map((cns ?? []).map((c) => [c.id, c.ten]));
    const GIOI: Record<string, string> = { "nữ": "Nữ", nam: "Nam", "khác": "Khác", chua_ro: "Chưa rõ" };
    const TUOI: Record<string, string> = { duoi_18: "Dưới 18", "18_24": "18–24", "25_34": "25–34", "35_44": "35–44", "45_54": "45–54", tu_55: "Từ 55", chua_ro: "Chưa có ngày sinh" };
    const dong: { nhom: string; muc: string; so: number }[] = [{ nhom: "Tổng", muc: "Tổng số khách", so: Number(t.tong ?? 0) }];
    const them = (nhom: string, o: unknown, nhan: (k: string) => string) => { for (const [k, v] of Object.entries((o ?? {}) as Record<string, number>).sort((a, b) => b[1] - a[1])) dong.push({ nhom, muc: nhan(k), so: Number(v) }); };
    them("Trạng thái", t.trang_thai, (k) => TRANG_THAI_KHACH[k]?.nhan ?? k); them("Hạng", t.hang, (k) => k); them("Giới tính", t.gioi_tinh, (k) => GIOI[k] ?? k); them("Độ tuổi", t.tuoi, (k) => TUOI[k] ?? k);
    them("Nguồn khách", t.nguon, (k) => NHAN_NGUON[k] ?? k); them("Chi nhánh", t.chi_nhanh, (k) => tenCn.get(k) ?? "Chưa gắn chi nhánh");
    dong.push({ nhom: "Thẻ, công nợ, điểm", muc: "Có thẻ đang dùng", so: Number(t.co_the ?? 0) }, { nhom: "Thẻ, công nợ, điểm", muc: "Đang nợ", so: Number(t.dang_no ?? 0) }, { nhom: "Thẻ, công nợ, điểm", muc: "Có điểm thưởng", so: Number(t.co_diem ?? 0) }, { nhom: "Thẻ, công nợ, điểm", muc: "Tổng điểm thưởng", so: Number(t.tong_diem ?? 0) });
    for (const x of (t.tinh ?? []) as { ten: string; so: number }[]) dong.push({ nhom: "Tỉnh/thành (10 nơi nhiều nhất)", muc: x.ten, so: Number(x.so) });
    for (const x of (t.moi_theo_thang ?? []) as { thang: string; so: number }[]) dong.push({ nhom: "Khách mới 12 tháng", muc: `${x.thang.slice(5)}/${x.thang.slice(0, 4)}`, so: Number(x.so) });
    bangs.push({ ten: "Thống kê khách", dong, cot: [{ nhan: "Nhóm", khoa: "nhom", rong: 30 }, { nhan: "Mục", khoa: "muc", rong: 34 }, { nhan: "Số khách", khoa: "so", so: true }] });
    tenTep = `thong-ke-khach-${hom}`;
  } else if (loai === "khach-dung-the") {
    const cnLoc = nd.chiNhanhId ?? (/^[0-9a-f-]{36}$/i.test(u.searchParams.get("cn") ?? "") ? u.searchParams.get("cn") : null);
    const f = docLocDungThe(Object.fromEntries(u.searchParams.entries()), cnLoc, hom);
    const the = await docHet((tu, den) => db.rpc("the_dung_loc", thamSoRpc(f)).order("ngay_cap", { ascending: false }).order("id").range(tu, den));
    const idsK = [...new Set(the.map((t) => t.khach_id))].filter((x): x is string => !!x), idsG = [...new Set(the.map((t) => t.goi_id))].filter((x): x is string => !!x), idsThe = the.map((t) => t.id).filter((x): x is string => !!x);
    const khach = new Map<string, { ho_ten: string; ma: string; dien_thoai: string | null }>(), goi = new Map<string, string>(), ganNhat = new Map<string, string>();
    for (let i = 0; i < idsK.length; i += 300) for (const k of (await db.from("khach_hang").select("id, ho_ten, ma, dien_thoai").in("id", idsK.slice(i, i + 300))).data ?? []) khach.set(k.id, k);
    for (let i = 0; i < idsG.length; i += 300) for (const g of (await db.from("goi_the").select("id, ten").in("id", idsG.slice(i, i + 300))).data ?? []) goi.set(g.id, g.ten);
    for (let i = 0; i < idsThe.length; i += 500) for (const g of (await db.rpc("the_gan_nhat", { p_ids: idsThe.slice(i, i + 500) })).data ?? []) ganNhat.set(g.the_id, g.ngay);
    const TT: Record<string, string> = { hoat_dong: "Đang dùng", sap_het: "Sắp hết", het_han: "Hết hạn", hoan_thanh: "Hoàn thành", thu_hoi: "Thu hồi", khoa: "Đã khoá" };
    bangs.push({ ten: "Khách dùng thẻ", dong: the.map((t) => {
      const k = khach.get(t.khach_id ?? ""), tongBuoi = t.so_buoi_tong ?? 0, con = t.so_buoi_con ?? 0, khongGh = tongBuoi >= 999999;
      return { khach: k?.ho_ten ?? "", ma_khach: k?.ma ?? "", dt: sdtTheoQuyen(nd, k?.dien_thoai), the: t.ma ?? "", goi: goi.get(t.goi_id ?? "") ?? "", loai: t.loai === "tien" ? "Thẻ tiền" : "Thẻ lần", cap: ngay(t.ngay_cap), han: t.han_dung && t.han_dung >= "2000-01-01" ? ngay(t.han_dung) : "Không hạn",
        gan: ngay(ganNhat.get(t.id ?? "")), lan: t.loai === "tien" ? "" : `${Math.max(0, tongBuoi - con)} / ${khongGh ? "Không giới hạn" : tongBuoi}`,
        con: t.loai === "tien" ? Number(t.so_du_tien ?? 0) : khongGh ? 0 : Math.max(0, con) * Number(t.gia_tri_buoi ?? 0), tt: TT[t.tinh_trang ?? "hoat_dong"] ?? "" };
    }),
      cot: [{ nhan: "Khách hàng", khoa: "khach", rong: 28 }, { nhan: "Mã khách", khoa: "ma_khach", rong: 14 }, { nhan: "Điện thoại", khoa: "dt", rong: 14 }, { nhan: "Mã thẻ", khoa: "the", rong: 14 }, { nhan: "Tên thẻ", khoa: "goi", rong: 34 }, { nhan: "Loại", khoa: "loai", rong: 12 }, { nhan: "Ngày cấp", khoa: "cap", rong: 12 }, { nhan: "Hết hạn", khoa: "han", rong: 12 }, { nhan: "Gần nhất", khoa: "gan", rong: 12 }, { nhan: "Lần sử dụng", khoa: "lan", rong: 18 }, { nhan: "Số tiền còn trong thẻ", khoa: "con", tien: true, rong: 20 }, { nhan: "Tình trạng", khoa: "tt", rong: 12 }] });
    tenTep = `khach-dung-the-${hom}`; Object.assign(chiTiet, { ...thamSoDiaChi(f), cn: cnLoc });
  } else if (loai === "khach-gan-day") {
    const cnLoc = nd.chiNhanhId ?? (/^[0-9a-f-]{36}$/i.test(u.searchParams.get("cn") ?? "") ? u.searchParams.get("cn") : null);
    const ds = await docHet((tu, den) => db.rpc("khach_gan_den_het", { p_cn: cnLoc ?? undefined }).range(tu, den));
    const ks = new Map<string, { ho_ten: string; ma: string; dien_thoai: string | null }>();
    for (let i = 0; i < ds.length; i += 300) for (const k of (await db.from("khach_hang").select("id, ho_ten, ma, dien_thoai").in("id", ds.slice(i, i + 300).map((d) => d.khach_id))).data ?? []) ks.set(k.id, k);
    // Số ngày chưa tương tác (0471): lần liên hệ gần nhất ngoài lần đến (view khach_tuong_tac_cuoi), cùng nghĩa cột trên trang; chưa có thì để trống.
    const tt = new Map<string, string>();
    for (let i = 0; i < ds.length; i += 300) {
      const { data: v, error: eTt } = await db.from("khach_tuong_tac_cuoi").select("khach_id, tt_luc").in("khach_id", ds.slice(i, i + 300).map((d) => d.khach_id));
      if (eTt) throw new Error(eTt.message);
      for (const r of v ?? []) if (r.khach_id && r.tt_luc) tt.set(r.khach_id, r.tt_luc);
    }
    const soNgayTt = (id: string) => { const l = tt.get(id); return l ? Math.round((Date.parse(hom) - Date.parse(ngayCuaIso(l))) / 86400000) : ""; };
    const xemSdt = coQuyen(nd, "khach.sdt");
    // Lần đến gần nhất = hoá đơn hoặc buổi trừ thẻ (cái muộn hơn), Số ngày chưa tới tính trong SQL giờ VN, cùng nghĩa cột trên trang (0414).
    // Lần cuối là buổi thẻ thì không có hoá đơn: cột Hoá đơn ghi "Buổi thẻ", số tiền để trống.
    bangs.push({ ten: "Khách gần đây", dong: ds.map((d) => { const k = ks.get(d.khach_id); return { khach: k?.ho_ten ?? "", ma: k?.ma ?? "", dt: xemSdt ? (k?.dien_thoai ?? "") : "", ngay: ngay(d.ngay), so_ngay: d.so_ngay == null ? "" : Number(d.so_ngay), so_ngay_tt: soNgayTt(d.khach_id), hd: d.hd_ma ?? "Buổi thẻ", tien: d.tien == null ? "" : Number(d.tien) }; }),
      cot: [{ nhan: "Khách hàng", khoa: "khach", rong: 28 }, { nhan: "Mã khách", khoa: "ma", rong: 16 }, { nhan: "Điện thoại", khoa: "dt", rong: 14 }, { nhan: "Lần đến gần nhất", khoa: "ngay", rong: 16 }, { nhan: "Số ngày chưa tới", khoa: "so_ngay", so: true, rong: 16 }, { nhan: "Số ngày chưa tương tác", khoa: "so_ngay_tt", so: true, rong: 20 }, { nhan: "Hoá đơn", khoa: "hd", rong: 16 }, { nhan: "Số tiền hoá đơn", khoa: "tien", tien: true, rong: 18 }] });
    tenTep = `khach-gan-day-${hom}`; Object.assign(chiTiet, { cn: cnLoc });
  } else if (loai === "marketing") {
    const den = ngayTham("den") ?? hom, tu = ngayTham("tu") ?? congNgay(den, -29);
    const [{ data: kq }, { data: nguon }, { data: cp }, { data: cd }] = await Promise.all([db.rpc("bc_phieu_marketing", { p_tu: tu, p_den: den, p_cn: nd.chiNhanhId ?? undefined }), db.from("nguon_lead").select("id, ten").order("thu_tu"),
      db.from("chi_phi_qc_ngay").select("chi_phi, chien_dich_id").gte("ngay", tu).lte("ngay", den), db.from("chien_dich").select("id, nguon_id")]);
    const ten = new Map((nguon ?? []).map((n) => [n.id, n.ten])), nguonCua = new Map((cd ?? []).map((c) => [c.id, c.nguon_id]));
    const chi = new Map<string, number>();
    for (const c of cp ?? []) { const n = nguonCua.get(c.chien_dich_id); if (n) chi.set(n, (chi.get(n) ?? 0) + Number(c.chi_phi)); }
    bangs.push({ ten: "Báo cáo marketing", dong: (kq ?? []).filter((r) => r.so_lead > 0 || chi.has(r.nguon_id)).map((r) => ({ nguon: ten.get(r.nguon_id) ?? "", lead: Number(r.so_lead), hop_le: Number(r.hop_le), lien_he: Number(r.da_lien_he), dat_lich: Number(r.da_dat_lich), den: Number(r.khach_den), hd: Number(r.co_hoa_don), chi: chi.get(r.nguon_id) ?? 0, thu: Number(r.thuc_thu) })),
      cot: [{ nhan: "Nguồn", khoa: "nguon", rong: 28 }, { nhan: "Lead", khoa: "lead", so: true }, { nhan: "Hợp lệ", khoa: "hop_le", so: true }, { nhan: "Đã liên hệ", khoa: "lien_he", so: true }, { nhan: "Đặt lịch", khoa: "dat_lich", so: true }, { nhan: "Khách đến", khoa: "den", so: true }, { nhan: "Có hoá đơn", khoa: "hd", so: true }, { nhan: "Chi phí QC", khoa: "chi", tien: true }, ...(chiDoanhSoCuaMinh(nd) ? [] : [{ nhan: "Thực thu", khoa: "thu", tien: true }])] });
    tenTep = `bao-cao-marketing-${tu}-${den}`; Object.assign(chiTiet, { tu, den });
  } else if (loai === "cong-no-ncc") {
    const { data } = await db.from("v_cong_no_ncc").select("*").order("con_no", { ascending: false });
    bangs.push({ ten: "Công nợ nhà cung cấp", dong: (data ?? []).filter((r) => Number(r.con_no) !== 0).map((r) => ({ ten: r.ten, han: Number(r.so_ngay_no), cuoi: ngay(r.thanh_toan_cuoi), no: Number(r.con_no) })), cot: [{ nhan: "Nhà cung cấp", khoa: "ten", rong: 36 }, { nhan: "Hạn thanh toán (ngày)", khoa: "han", so: true }, { nhan: "Thanh toán gần nhất", khoa: "cuoi", rong: 18 }, { nhan: "Còn nợ", khoa: "no", tien: true }] });
    tenTep = `cong-no-ncc-${hom}`;
  }
  else if (loai === "danh-muc") {
    // Danh mục dịch vụ / gói thẻ / sản phẩm (kiểu "Xuất ra Excel" ở Danh mục của SalonHero). Không có giá vốn khi người xuất thiếu quyền xem tiền.
    const tien = coQuyen(nd, "gia_von.xem");  // giá vốn / giá nhập: chỉ Chủ (rà soát 24/12/2026, trước là baocao.tien + baocao.tong)
    const [{ data: dv }, { data: nhomDv }, { data: gt }, { data: sp }] = await Promise.all([
      db.from("dich_vu").select("ma, nhom_id, ten, don_vi_tinh, thoi_luong_phut, gia, gia_von, vat_pct, hoat_dong, dat_online").order("ma"),
      db.from("dich_vu_nhom").select("id, ten"),
      db.from("goi_the").select("ma, ten, loai, gia, so_buoi, gia_tri_the, han_dung_thang, han_dung_ngay, hoat_dong").order("ma"),
      db.from("san_pham").select("ma, ten, nhom, don_vi, gia_ban, gia_nhap_don_vi, ton_toi_thieu, hoat_dong").order("ma"),
    ]);
    const tenNhom = new Map((nhomDv ?? []).map((n) => [n.id, n.ten]));
    const tt = (b: boolean | null) => (b ? "Đang bán" : "Ngừng");
    bangs.push({ ten: "Dịch vụ", dong: (dv ?? []).map((r) => ({ ma: r.ma, nhom: r.nhom_id ? tenNhom.get(r.nhom_id) ?? "" : "", ten: r.ten, dvt: r.don_vi_tinh, tg: r.thoi_luong_phut, gia: Number(r.gia), von: tien ? Number(r.gia_von ?? 0) : "", vat: r.vat_pct, on: r.dat_online ? "Có" : "", tt: tt(r.hoat_dong) })),
      cot: [{ nhan: "Mã", khoa: "ma", rong: 14 }, { nhan: "Nhóm", khoa: "nhom", rong: 24 }, { nhan: "Tên dịch vụ", khoa: "ten", rong: 48 }, { nhan: "Đơn vị", khoa: "dvt", rong: 10 }, { nhan: "Thời gian (phút)", khoa: "tg", so: true }, { nhan: "Giá bán", khoa: "gia", tien: true }, ...(tien ? [{ nhan: "Giá vốn", khoa: "von", tien: true }] : []), { nhan: "VAT (%)", khoa: "vat", so: true }, { nhan: "Đặt online", khoa: "on", rong: 10 }, { nhan: "Tình trạng", khoa: "tt", rong: 12 }] });
    bangs.push({ ten: "Gói thẻ", dong: (gt ?? []).map((r) => ({ ma: r.ma, ten: r.ten, loai: r.loai, gia: Number(r.gia), buoi: r.so_buoi ?? "", gtt: r.gia_tri_the != null ? Number(r.gia_tri_the) : "", han: nhanHanThe(r.han_dung_thang, r.han_dung_ngay), tt: tt(r.hoat_dong) })),
      cot: [{ nhan: "Mã", khoa: "ma", rong: 14 }, { nhan: "Tên gói", khoa: "ten", rong: 52 }, { nhan: "Loại", khoa: "loai", rong: 10 }, { nhan: "Giá bán", khoa: "gia", tien: true }, { nhan: "Số buổi", khoa: "buoi", so: true }, { nhan: "Giá trị thẻ", khoa: "gtt", tien: true }, { nhan: "Thời hạn thẻ", khoa: "han", rong: 18 }, { nhan: "Tình trạng", khoa: "tt", rong: 12 }] });
    bangs.push({ ten: "Sản phẩm", dong: (sp ?? []).map((r) => ({ ma: r.ma, ten: r.ten, nhom: r.nhom ?? "", dv: r.don_vi ?? "", ban: Number(r.gia_ban ?? 0), nhap: tien ? Number(r.gia_nhap_don_vi ?? 0) : "", min: r.ton_toi_thieu ?? "", tt: tt(r.hoat_dong) })),
      cot: [{ nhan: "Mã", khoa: "ma", rong: 14 }, { nhan: "Sản phẩm", khoa: "ten", rong: 52 }, { nhan: "Nhóm", khoa: "nhom", rong: 22 }, { nhan: "Đơn vị", khoa: "dv", rong: 10 }, { nhan: "Giá bán", khoa: "ban", tien: true }, ...(tien ? [{ nhan: "Giá nhập", khoa: "nhap", tien: true }] : []), { nhan: "Tồn tối thiểu", khoa: "min", so: true }, { nhan: "Tình trạng", khoa: "tt", rong: 12 }] });
    tenTep = `danh-muc-${hom}`;
  }
  return phanHoiExcel(db, nd, bangs, { tenTep, doiTuong: "bao_cao", chiTiet });
}
