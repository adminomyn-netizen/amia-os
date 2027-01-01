import Link from "next/link";
import { notFound } from "next/navigation";
import { yeuCauQuyen } from "@/lib/auth";
import { coQuyen, duocTruBuoiTrucTiep } from "@/lib/quyen";
import { sb } from "@/lib/db";
import { giaTriThe, ngayCuaIso, ngayGioVN, ngayVN, tienVN } from "@/lib/dinh-dang";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { HangChiSo } from "@/components/ui/HangChiSo";
import { MucTrang } from "@/components/ui/MucTrang";
import { Bang, type Cot } from "@/components/ui/Table";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { NutHop } from "@/components/ui/BieuMau";
import { NutBuoi } from "@/components/the/NutBuoi";
import { NutSuaThe } from "@/components/the/NutSuaThe";
import { baoLuuThe, ketThucBaoLuuThe, dieuChinhThe, doiTrangThaiThe, giaHanNhieuThe, henBuoiKeTiep, huyBuoi, thucHienBuoi, thuHoiThe } from "../actions";
import { NhanTinhTrangThe } from "@/components/the/NhanTinhTrangThe";
import { lichSuSuaThe } from "@/lib/lich-su-sua-the";
import { MAU_TRANG_THAI, NHAN_TRANG_THAI } from "@/lib/lich-hen";
import { luaChonNhanVien } from "@/lib/lua-chon-nhan-vien";
import { duyetYeuCauThe, huyYeuCauThe, tuChoiYeuCauThe, xinDieuChinhThe } from "../xin-dieu-chinh-actions";
import { loaiXinDuoc, moTaViecXin, NHAN_LOAI_XIN_THE, TT_XIN_THE, type LoaiXinThe } from "@/lib/xin-dieu-chinh-the";

const NHAN_LOAI: Record<string, string> = { cap: "Cấp thẻ", dung_buoi: "Dùng 1 buổi", hoan_buoi: "Hoàn buổi", dieu_chinh: "Điều chỉnh", nap: "Nạp tiền", tru_tien: "Trừ tiền", hoan_tien: "Hoàn tiền", thu_hoi: "Thu hồi", khoa: "Khoá thẻ", mo_khoa: "Mở khoá thẻ", sua_the: "Sửa thẻ" };

export default async function HoSoThe({ params }: { params: Promise<{ id: string }> }) {
  const nd = await yeuCauQuyen("the.xem");
  const { id } = await params;
  const db = sb();
  const { data: t } = await db.from("v_the_khach").select("*").eq("id", id).maybeSingle();
  if (!t || (nd.chiNhanhId && t.chi_nhanh_id !== nd.chiNhanhId)) notFound();
  const [{ data: so }, { data: buoi }, { data: nv }, { data: k }, { data: g }, { data: dv }, { data: lk }, { data: heKt }] = await Promise.all([
    db.from("the_so_cai").select("*").eq("the_id", id).order("id", { ascending: false }),
    db.from("buoi_thuc_hien").select("*").eq("the_id", id).order("tao_luc", { ascending: false }),
    db.from("nhan_vien").select("id, ho_ten, vai_tro, hoat_dong"), db.from("khach_hang").select("id, ho_ten, ma").eq("id", t.khach_id ?? "").maybeSingle(),
    db.from("goi_the").select("ten").eq("id", t.goi_id ?? "").maybeSingle(), db.from("dich_vu").select("id, ten").eq("hoat_dong", true),
    db.from("goi_the_dich_vu").select("dich_vu_id").eq("goi_id", t.goi_id ?? ""),
    db.from("the_buoi_ke_tiep").select("id, ngay_hen, noi_dung, nguoi_id, tao_luc").eq("the_id", id).order("ngay_hen", { ascending: false }).limit(10),
  ]);
  // Buổi dùng thẻ thời SalonHero (trước 17/11/2026): dòng dịch vụ trừ thẻ trên hoá đơn SH không huỷ (hoa_don_dong.the_khach_sh_id).
  // Người làm: nhân viên AMIA đã khớp (dong_nhan_vien), không có thì tên gốc SalonHero (bảng tra 0479). Chỉ đọc, không đổi số dư.
  type DongSh = { id: string; ten: string; so_luong: number; hoa_don: { id: string; ma: string; sh_ma: string | null; ngay_hd: string }; dong_nhan_vien: { vai: string; nhan_vien_id: string }[] };
  const [{ data: dongShGoc }, { data: nlSh }] = t.sh_id != null && t.loai === "lan" ? await Promise.all([
    db.from("hoa_don_dong").select("id, ten, so_luong, hoa_don!inner(id, ma, sh_ma, ngay_hd, trang_thai), dong_nhan_vien(vai, nhan_vien_id)").eq("the_khach_sh_id", t.sh_id).neq("loai", "san_pham").neq("hoa_don.trang_thai", "huy"),
    db.from("hoa_don_dong_nguoi_lam_sh").select("dong_id, nguoi_lam, tu_van").eq("the_sh_id", t.sh_id),
  ]) : [{ data: [] }, { data: [] }];
  const buoiSh = ((dongShGoc ?? []) as unknown as DongSh[]).sort((a, b) => b.hoa_don.ngay_hd.localeCompare(a.hoa_don.ngay_hd));
  const tenGocSh = new Map((nlSh ?? []).map((x) => [x.dong_id, x]));
  const tongBuoiSh = buoiSh.reduce((s, r) => s + Number(r.so_luong || 0), 0);
  // Bảo lưu liệu trình (0372): mỗi thẻ 1 lần, 90 ngày; thẻ đang bảo lưu bị khoá.
  const { data: bl } = await db.from("the_bao_luu").select("tu_ngay, het_han, ly_do, ket_thuc_luc").eq("the_id", id).maybeSingle();
  const dangBaoLuu = !!bl && !bl.ket_thuc_luc;
  // Người làm (nhiều người) + tư vấn của từng buổi (0321). Buổi cũ không có dòng thì hiện người chính như trước.
  const idsBuoi = (buoi ?? []).map((b) => b.id);
  const [{ data: bnv }, { data: ptv }] = idsBuoi.length ? await Promise.all([
    db.from("buoi_nhan_vien").select("buoi_id, nhan_vien_id, vai, thu_tu").in("buoi_id", idsBuoi).order("thu_tu"),
    db.from("phieu_tu_van").select("buoi_id, ma, dat_van_de, phan_tich").in("buoi_id", idsBuoi),
  ]) : [{ data: [] }, { data: [] }];
  const nguoiBuoi = (buoiId: string, vai: string) => (bnv ?? []).filter((x) => x.buoi_id === buoiId && x.vai === vai).map((x) => x.nhan_vien_id);
  const tvBuoi = new Map((ptv ?? []).map((p) => [p.buoi_id, p]));
  // Lịch hẹn của chủ thẻ (lich_hen không gắn thẻ; lịch nào đã trừ buổi của CHÍNH thẻ này thì đánh dấu theo buoi_thuc_hien.lich_hen_id).
  const xemLich = coQuyen(nd, "lich.xem"), bayGio = new Date().toISOString();
  const lichCuaThe = new Set((buoi ?? []).filter((b) => b.trang_thai !== "huy" && b.lich_hen_id).map((b) => b.lich_hen_id as string));
  const COT_LICH = "id, bat_dau, trang_thai, dich_vu_ten, nhan_vien_id, nhan_vien_ten, chi_nhanh_id, ma_dat_lich";
  const qLich = () => { const q = db.from("lich_hen").select(COT_LICH).eq("khach_id", t.khach_id ?? ""); return nd.chiNhanhId ? q.eq("chi_nhanh_id", nd.chiNhanhId) : q; };
  const [{ data: lichToi }, { data: lichQua }] = xemLich && t.khach_id ? await Promise.all([
    qLich().gte("bat_dau", bayGio).order("bat_dau").limit(10), qLich().lt("bat_dau", bayGio).order("bat_dau", { ascending: false }).limit(10),
  ]) : [{ data: [] }, { data: [] }];
  const thieu = [...lichCuaThe].filter((x) => !(lichQua ?? []).some((l) => l.id === x) && !(lichToi ?? []).some((l) => l.id === x));
  const { data: lichThem } = thieu.length && xemLich ? await qLich().in("id", thieu) : { data: [] };
  const dsLich = [...(lichToi ?? []).map((l) => ({ ...l, toi: true })), ...[...(lichQua ?? []), ...(lichThem ?? [])].sort((a, b) => b.bat_dau.localeCompare(a.bat_dau)).map((l) => ({ ...l, toi: false }))];
  // Lịch không ghi sẵn tên dịch vụ thì lấy từ lich_hen_dich_vu (như hồ sơ khách).
  const idsThieuDv = dsLich.filter((l) => !l.dich_vu_ten).map((l) => l.id);
  const { data: lhdv } = idsThieuDv.length ? await db.from("lich_hen_dich_vu").select("lich_id, dich_vu(ten)").in("lich_id", idsThieuDv) : { data: [] as { lich_id: string; dich_vu: { ten: string } | null }[] };
  const dvLich = new Map<string, string[]>();
  for (const d of lhdv ?? []) { const ten = (d.dich_vu as unknown as { ten: string } | null)?.ten; if (ten) dvLich.set(d.lich_id, [...(dvLich.get(d.lich_id) ?? []), ten]); }
  const tenNv = new Map((nv ?? []).map((n) => [n.id, n.ho_ten]));
  // Lịch không ghi người làm (lịch đặt không chọn KTV, lịch chuyển từ SalonHero) thì lấy người làm + dịch vụ
  // từ các buổi đã trừ gắn với lịch đó (mọi thẻ của khách). Chị Dung 5/12: "các ca này k thấy người làm".
  const idsLichDs = dsLich.map((l) => l.id);
  const { data: buoiLich } = idsLichDs.length ? await db.from("buoi_thuc_hien").select("id, lich_hen_id, nv_thuc_hien_id, dich_vu_id, trang_thai").in("lich_hen_id", idsLichDs).neq("trang_thai", "huy") : { data: [] as { id: string; lich_hen_id: string | null; nv_thuc_hien_id: string | null; dich_vu_id: string | null; trang_thai: string }[] };
  const idsBuoiLich = (buoiLich ?? []).map((b) => b.id), idsDvBuoi = [...new Set((buoiLich ?? []).map((b) => b.dich_vu_id).filter((x): x is string => !!x))];
  const [{ data: bnvLich }, { data: dvBuoi }] = await Promise.all([
    idsBuoiLich.length ? db.from("buoi_nhan_vien").select("buoi_id, nhan_vien_id, vai, thu_tu").in("buoi_id", idsBuoiLich).eq("vai", "thuc_hien").order("thu_tu") : Promise.resolve({ data: [] as { buoi_id: string; nhan_vien_id: string }[] }),
    idsDvBuoi.length ? db.from("dich_vu").select("id, ten").in("id", idsDvBuoi) : Promise.resolve({ data: [] as { id: string; ten: string }[] }),
  ]);
  const tenDvBuoi = new Map((dvBuoi ?? []).map((d) => [d.id, d.ten]));
  const nguoiLich = new Map<string, string[]>(), dvTuBuoi = new Map<string, string[]>();
  for (const b of buoiLich ?? []) {
    if (!b.lich_hen_id) continue;
    const ds = (bnvLich ?? []).filter((x) => x.buoi_id === b.id).map((x) => x.nhan_vien_id);
    for (const x of ds.length ? ds : b.nv_thuc_hien_id ? [b.nv_thuc_hien_id] : []) { const ten = tenNv.get(x); const cu = nguoiLich.get(b.lich_hen_id) ?? []; if (ten && !cu.includes(ten)) nguoiLich.set(b.lich_hen_id, [...cu, ten]); }
    const tenD = b.dich_vu_id ? tenDvBuoi.get(b.dich_vu_id) : undefined; const cuD = dvTuBuoi.get(b.lich_hen_id) ?? [];
    if (tenD && !cuD.includes(tenD)) dvTuBuoi.set(b.lich_hen_id, [...cuD, tenD]);
  }
  const dsSua = lichSuSuaThe(so ?? [], t.loai ?? "lan");
  const tenDv = new Map((dv ?? []).map((d) => [d.id, d.ten]));
  const dvLC = (lk?.length ? (dv ?? []).filter((d) => lk.some((l) => l.dich_vu_id === d.id)) : t.goi_id ? [] : dv ?? []).map((d) => ({ gia_tri: d.id, nhan: d.ten }));
  // Ô chọn người làm / bác sĩ: chỉ nhân viên đang làm (tên người đã nghỉ vẫn hiện ở các dòng cũ qua tenNv).
  const nvDangLam = (nv ?? []).filter((n) => n.hoat_dong);
  const nvLC = luaChonNhanVien(nvDangLam.filter((n) => n.vai_tro !== "nha_dau_tu"));
  const bsLC = [{ gia_tri: "", nhan: "Không có" }, ...nvDangLam.filter((n) => n.vai_tro === "bac_si").map((n) => ({ gia_tri: n.id, nhan: n.ho_ten }))];
  const dieuChinh = coQuyen(nd, "the.dieuchinh");
  // Ô "Giá trị cả thẻ" (kế toán 26/12/2026): ưu tiên dòng hoá đơn bán thẻ (thành tiền sau giảm giá dòng ÷ số lượng thẻ của dòng);
  // không có hoá đơn (cấp tay, chuyển từ phần mềm cũ) thì dùng giaTriThe như màn danh sách thẻ: tổng tiền thẻ, hoặc giá 1 buổi × tổng buổi.
  const { data: dongBan } = t.hoa_don_dong_id ? await db.from("hoa_don_dong").select("thanh_tien, so_luong").eq("id", t.hoa_don_dong_id).maybeSingle() : { data: null };
  const giaTheoHd = dongBan?.thanh_tien != null && Number(dongBan.so_luong) > 0 ? Math.round(Number(dongBan.thanh_tien) / Number(dongBan.so_luong)) : null;
  const giaTinh = giaTheoHd ?? giaTriThe(t);
  const giaTriCaThe = { nhan: "Giá trị cả thẻ", so: giaTinh == null ? "Chưa ghi" : tienVN(giaTinh),
    ghiChu: giaTheoHd != null ? "Theo hoá đơn bán thẻ" : t.tong_tien != null ? "Theo tổng tiền thẻ" : giaTinh != null ? "Giá 1 buổi × tổng buổi" : (t.so_buoi_tong ?? 0) >= 999999 ? "Thẻ không giới hạn buổi" : undefined };
  // Xin điều chỉnh thẻ (0443): người xem thẻ không có the.dieuchinh gửi yêu cầu; kế toán / quản lý duyệt ở Trung tâm phê duyệt.
  const { data: dsYc } = await db.from("the_yeu_cau_dieu_chinh").select("*").eq("the_id", id).order("xin_luc", { ascending: false }).limit(20);
  const ycCho = (dsYc ?? []).find((y) => y.trang_thai === "cho_duyet");
  // Dải "Chờ duyệt" (chị Dung 28/12/2026: dòng cũ mờ, chìm): người có the.dieuchinh duyệt / từ chối ngay trên dải (cùng action với Trung tâm phê duyệt), trừ yêu cầu của chính mình.
  const duyetTaiCho = !!ycCho && dieuChinh && (ycCho.nguoi_xin_id !== nd.nhanVienId || nd.vaiTro === "ky_thuat");
  const ycXuLy = (dsYc ?? []).filter((y) => y.trang_thai !== "cho_duyet");
  const loaiXin = dieuChinh || ycCho ? [] : loaiXinDuoc(t.trang_thai).filter((l) => l !== "mo_khoa" || !dangBaoLuu);

  type DongYc = NonNullable<typeof dsYc>[number];
  const cotYc: Cot<DongYc>[] = [
              { nhan: "Xin lúc", chinh: true, hienThi: (r) => <div><span className="tabular-nums">{ngayGioVN(r.xin_luc)}</span><div className="text-[12.5px] text-muc-3">{r.ma} · {tenNv.get(r.nguoi_xin_id) ?? ""}</div></div> },
              { nhan: "Việc", hienThi: (r) => `${NHAN_LOAI_XIN_THE[r.loai as LoaiXinThe] ?? r.loai}${r.loai === "gia_han" ? `: ${ngayVN(r.han_cu) || "không hạn"} → ${ngayVN(r.han_moi)}` : ""}` },
              { nhan: "Lý do", hienThi: (r) => <span className="[overflow-wrap:anywhere]">{r.ly_do}</span> },
              { nhan: "Trạng thái", hienThi: (r) => <div><NhanTrangThai kieu={TT_XIN_THE[r.trang_thai]?.kieu ?? "tram"}>{TT_XIN_THE[r.trang_thai]?.ten ?? r.trang_thai}</NhanTrangThai>
                {r.duyet_luc && r.trang_thai !== "huy" && <div className="mt-0.5 text-[12.5px] text-muc-3">{tenNv.get(r.nguoi_duyet_id ?? "") ?? ""} · {ngayGioVN(r.duyet_luc)}</div>}
                {r.ly_do_tu_choi && <div className="mt-0.5 text-[13px] text-loi">{r.ly_do_tu_choi}</div>}</div> },
              { nhan: "", hienThi: (r) => (r.trang_thai === "cho_duyet" && r.nguoi_xin_id === nd.nhanVienId ? <NutHop kieu="chu" nguy nhan="Huỷ yêu cầu" tieuDe="Huỷ yêu cầu" xacNhan={`Huỷ yêu cầu ${r.ma}?`} an={{ id: r.id }} nhanLuu="Huỷ yêu cầu" action={huyYeuCauThe} /> : null) },
  ];

  return (
    <>
      <TieuDeNoi tieuDe={t.ma ?? ""} phu={<span className="flex flex-wrap items-center gap-2"><span>{g?.ten}</span><NhanTinhTrangThe tt={t.tinh_trang} />{bl && <NhanTrangThai kieu={dangBaoLuu ? "cho" : "tram"}>{dangBaoLuu ? `Bảo lưu đến ${ngayVN(bl.het_han)}` : "Đã hết bảo lưu"}</NhanTrangThai>}{k && <Link href={`/khach-hang/${k.id}`} className="font-medium text-nhan-dam hover:underline">{k.ho_ten} · {k.ma}</Link>}{t.cap_tay && <NhanTrangThai kieu="cho">Cấp tay, không tính doanh thu</NhanTrangThai>}</span>}>
        {t.loai === "lan" && coQuyen(nd, "the.thuchien") && (t.tinh_trang === "hoat_dong" || t.tinh_trang === "sap_het") && <NutBuoi theId={id} nhanVien={nvLC} bacSi={bsLC} dichVu={dvLC} goiId={t.goi_id} tenThe={g?.ten ?? t.ma ?? ""} buoiCon={Number(t.so_buoi_con ?? 0)} buoiTong={t.so_buoi_tong == null ? null : Number(t.so_buoi_tong)} action={thucHienBuoi} truTrucTiep={duocTruBuoiTrucTiep(nd)} />}
        {t.loai === "lan" && coQuyen(nd, "the.thuchien") && (t.tinh_trang === "hoat_dong" || t.tinh_trang === "sap_het") && <NutHop kieu="phu" nhan="Hẹn buổi kế tiếp" tieuDe="Hẹn buổi kế tiếp" moTa="Ghi ngày + nội dung buổi sau và tạo nhắc ở hồ sơ khách. Không trừ buổi, không đổi tiền." an={{ the_id: id }} truong={[{ ten: "ke_tiep_ngay", nhan: "Ngày hẹn", loai: "ngay", batBuoc: true }, { ten: "ke_tiep_noi_dung", nhan: "Nội dung buổi kế tiếp", loai: "nhieu_dong", goiY: "Vd: làm vùng cổ, kiểm tra sau 2 tuần" }]} action={henBuoiKeTiep} />}
        {dieuChinh && t.trang_thai !== "thu_hoi" && <NutSuaThe kieu="chinh" t={{ id, ma: t.ma ?? "", loai: t.loai ?? "lan", han_dung: t.han_dung, gia_tri_buoi: t.gia_tri_buoi, ghi_chu: t.ghi_chu }} maKhach={k?.ma ?? ""} />}
        {dieuChinh && t.trang_thai !== "thu_hoi" && <NutHop kieu="phu" nhan="Gia hạn thẻ" tieuDe={`Gia hạn thẻ ${t.ma ?? ""}`} moTa="Đặt ngày hết hạn mới cho thẻ. Không đổi số buổi / số dư / tiền. Ghi vào Lịch sử thẻ." an={{ ids: id }} giaTri={{ han_moi: t.han_dung ?? "" }} truong={[{ ten: "han_moi", nhan: "Ngày hết hạn mới", loai: "ngay", batBuoc: true }, { ten: "ly_do", nhan: "Lý do (không bắt buộc)", loai: "chu", rong: true }]} nhanLuu="Gia hạn thẻ" action={giaHanNhieuThe} />}
        {dieuChinh && t.loai === "lan" && t.trang_thai === "hoat_dong" && !bl && <NutHop kieu="phu" nhan="Bảo lưu liệu trình" tieuDe="Bảo lưu liệu trình" moTa="Điều kiện: còn trên 50% buổi chưa dùng, mỗi thẻ bảo lưu 1 lần, phải có lý do chính đáng và xác nhận (sức khoẻ, công tác dài hạn, bất khả kháng). Tối đa 90 ngày; thẻ sẽ bị khoá trong thời gian bảo lưu. Gửi yêu cầu trước lịch hẹn gần nhất ít nhất 5 ngày." an={{ the_id: id }} truong={[{ ten: "ly_do", nhan: "Lý do + xác nhận", loai: "nhieu_dong", batBuoc: true, goiY: "Vd: mang thai có giấy xác nhận; công tác nước ngoài 2 tháng" }]} nhanLuu="Bảo lưu" action={baoLuuThe} />}
        {dieuChinh && dangBaoLuu && <NutHop kieu="phu" nhan="Kết thúc bảo lưu" tieuDe="Kết thúc bảo lưu" moTa="Khách quay lại dùng liệu trình: thẻ mở khoá." an={{ the_id: id }} truong={[{ ten: "ly_do", nhan: "Ghi chú", loai: "nhieu_dong" }]} nhanLuu="Mở khoá thẻ" action={ketThucBaoLuuThe} />}
        {dieuChinh && <NutHop kieu="phu" nhan="Điều chỉnh số dư" tieuDe="Điều chỉnh thẻ" moTa="Cộng hoặc trừ (dùng số âm). Mọi điều chỉnh đều ghi lý do vào lịch sử." an={{ the_id: id }} truong={[{ ten: t.loai === "lan" ? "so_buoi" : "so_tien", nhan: t.loai === "lan" ? "Số buổi cộng/trừ (VD 2 hoặc -1)" : "Số tiền cộng/trừ (VD 500000 hoặc -200000)", loai: "chu", batBuoc: true, rong: true }, { ten: "ly_do", nhan: "Lý do", loai: "nhieu_dong", batBuoc: true }]} action={dieuChinhThe} />}
        {dieuChinh && t.trang_thai !== "thu_hoi" && <NutHop kieu="phu" nhan={t.trang_thai === "khoa" ? "Mở khoá thẻ" : "Khoá thẻ"} tieuDe={t.trang_thai === "khoa" ? "Mở khoá thẻ" : "Khoá thẻ"} moTa={t.trang_thai === "khoa" ? "Cho phép dùng thẻ trở lại. Lý do được ghi vào lịch sử thẻ." : "Thẻ khoá không dùng được cho tới khi mở lại. Lý do được ghi vào lịch sử thẻ."} an={{ the_id: id, trang_thai: t.trang_thai === "khoa" ? "hoat_dong" : "khoa" }} truong={[{ ten: "ly_do", nhan: t.trang_thai === "khoa" ? "Lý do mở khoá" : "Lý do khoá", loai: "nhieu_dong", batBuoc: true, goiY: t.trang_thai === "khoa" ? "Vd: khách đã thanh toán đủ, xác nhận lại" : "Vd: khách tranh chấp hoá đơn, chờ chị Dung xác nhận" }]} nhanLuu="Xác nhận" action={doiTrangThaiThe} />}
        {dieuChinh && t.trang_thai !== "thu_hoi" && <NutHop kieu="chu" nguy nhan="Thu hồi thẻ" tieuDe={`Thu hồi thẻ ${t.ma ?? ""}`}
          moTa="Thẻ đã thu hồi KHÔNG cấp lại được, chỉ có thể cấp thẻ mới. Thu hồi không hoàn tiền và không đụng tới hoá đơn, sổ quỹ: nếu trả tiền cho khách thì ghi một phiếu chi ở Sổ quỹ."
          an={{ the_id: id }} truong={[{ ten: "ly_do", nhan: "Lý do thu hồi", loai: "nhieu_dong", batBuoc: true, goiY: "Vd: khách chuyển nhượng, cấp nhầm thẻ" }]} nhanLuu="Thu hồi thẻ" action={thuHoiThe} />}
        {loaiXin.length > 0 && <NutHop kieu="phu" nhan="Xin điều chỉnh thẻ" tieuDe={`Xin điều chỉnh thẻ ${t.ma ?? ""}`}
          moTa="Gửi kế toán hoặc quản lý duyệt. Thẻ chưa đổi gì cho tới khi được duyệt; duyệt xong hệ thống tự làm đúng việc đã xin và ghi vào lịch sử thẻ. Mỗi thẻ chỉ có 1 yêu cầu chờ duyệt."
          an={{ the_id: id }} giaTri={{ loai: loaiXin[0], han_moi: t.han_dung ?? "" }} nhanLuu="Gửi yêu cầu"
          truong={[{ ten: "loai", nhan: "Việc cần làm", loai: "chon", batBuoc: true, luaChon: loaiXin.map((l) => ({ gia_tri: l, nhan: NHAN_LOAI_XIN_THE[l] })) },
            { ten: "han_moi", nhan: "Ngày hết hạn mới", loai: "ngay", batBuoc: true, hienKhi: { ten: "loai", la: ["gia_han"] }, ghiChu: `Hạn hiện tại: ${ngayVN(t.han_dung) || "không hạn"}.` },
            { ten: "ly_do", nhan: "Lý do", loai: "nhieu_dong", batBuoc: true, goiY: "Vd: khách ốm phải hoãn liệu trình, xin gia hạn thêm 1 tháng" }]} action={xinDieuChinhThe} />}
      </TieuDeNoi>
      {ycCho && (
        <div role="status" className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-nho border-2 border-canh-bao bg-canh-bao-nen px-4 py-3 text-canh-bao">
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-semibold">Chờ duyệt · {moTaViecXin(ycCho.loai, ycCho.han_moi)} · {tenNv.get(ycCho.nguoi_xin_id) ?? ""}, {ngayGioVN(ycCho.xin_luc)}</p>
            <p className="mt-0.5 text-[13.5px] [overflow-wrap:anywhere]">Lý do: {ycCho.ly_do}</p>
          </div>
          {duyetTaiCho && (
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <NutHop kieu="chinh" nhan="Duyệt" tieuDe="Duyệt" xacNhan={`Duyệt ${ycCho.ma}: ${moTaViecXin(ycCho.loai, ycCho.han_moi)}?`} an={{ id: ycCho.id }} nhanLuu="Duyệt" action={duyetYeuCauThe} />
              <NutHop kieu="phu" nhan="Từ chối" tieuDe="Từ chối" an={{ id: ycCho.id }} truong={[{ ten: "ly_do", nhan: "Lý do từ chối", loai: "nhieu_dong", batBuoc: true }]} nhanLuu="Từ chối" action={tuChoiYeuCauThe} />
            </div>
          )}
        </div>
      )}
      {t.trang_thai === "thu_hoi" && (() => { const k0 = (so ?? []).find((r) => r.loai === "thu_hoi"); return <p className="mb-4 rounded-nho border border-vien bg-loi-nen px-4 py-3 text-[14px] text-loi">Thẻ đã thu hồi{k0 ? <>: {k0.ghi_chu} <span className="text-muc-3">({ngayGioVN(k0.tao_luc)}{tenNv.get(k0.nguoi_id ?? "") ? `, ${tenNv.get(k0.nguoi_id ?? "")}` : ""})</span></> : " (chuyển từ SalonHero)."}</p>; })()}
      {t.trang_thai === "khoa" && (() => { const k0 = (so ?? []).find((r) => r.loai === "khoa"); return k0 ? <p className="mb-4 rounded-nho border border-vien bg-dat-nen px-4 py-3 text-[14px] text-muc-2">Thẻ đang khoá: {k0.ghi_chu} <span className="text-muc-3">({ngayGioVN(k0.tao_luc)}{tenNv.get(k0.nguoi_id ?? "") ? `, ${tenNv.get(k0.nguoi_id ?? "")}` : ""})</span></p> : null; })()}
      <HangChiSo muc={t.loai === "lan"
        ? [{ nhan: "Buổi còn lại", so: (t.so_buoi_tong ?? 0) >= 999999 ? "Không giới hạn" : `${t.so_buoi_con}/${t.so_buoi_tong}` }, { nhan: "Doanh thu mỗi buổi", so: tienVN(t.gia_tri_buoi) }, giaTriCaThe, { nhan: "Ngày cấp", so: ngayVN(t.ngay_cap) }, { nhan: "Hạn dùng", so: ngayVN(t.han_dung) || "Không hạn" }]
        : [{ nhan: "Số dư", so: tienVN(t.so_du_tien) }, { nhan: "Đã nạp", so: tienVN(t.tong_tien) }, { nhan: "Ngày cấp", so: ngayVN(t.ngay_cap) }, { nhan: "Hạn dùng", so: ngayVN(t.han_dung) || "Không hạn" }]} />
      <div className="mt-8 space-y-8">
        {t.loai === "lan" && (
          <MucTrang noi tieuDe="Các buổi đã làm">
            <Bang duLieu={buoi ?? []} khoa={(r) => r.id} trong={buoiSh.length ? "Chưa làm buổi nào trên AMIA OS (buổi thời SalonHero ở mục dưới)." : "Chưa làm buổi nào."} cot={[
              { nhan: "Ngày", hienThi: (r) => ngayVN(r.ngay_lam) }, { nhan: "Dịch vụ", hienThi: (r) => tenDv.get(r.dich_vu_id) ?? "" }, { nhan: "Người làm", hienThi: (r) => { const ds = nguoiBuoi(r.id, "thuc_hien"); return (ds.length ? ds : [r.nv_thuc_hien_id]).map((x) => tenNv.get(x) ?? "").filter(Boolean).join(", "); } },
              { nhan: "Tư vấn", hienThi: (r) => { const ds = nguoiBuoi(r.id, "tu_van").map((x) => tenNv.get(x) ?? "").filter(Boolean), p = tvBuoi.get(r.id);
                return ds.length || p ? <span className="block max-w-[280px] text-[13px]">{ds.join(", ")}{p && <span className="block text-muc-3">{[p.dat_van_de, p.phan_tich].filter(Boolean).join(" · ")}</span>}</span> : ""; } },
              { nhan: "Tham số", hienThi: (r) => Object.entries((r.tham_so ?? {}) as Record<string, unknown>).map(([a, b]) => `${a}: ${b}`).join(", ") },
              { nhan: "Doanh thu buổi", hienThi: (r) => (r.trang_thai === "huy" ? <s className="text-muc-3">{tienVN(r.doanh_thu_buoi)}</s> : tienVN(r.doanh_thu_buoi)), phai: true },
              { nhan: "", hienThi: (r) => <Link href={`/in/phieu-lam/${r.id}`} target="_blank" className="whitespace-nowrap text-[13px] font-medium text-nhan-dam hover:underline">In phiếu</Link> },
              { nhan: "", hienThi: (r) => (r.trang_thai === "huy" ? <span className="text-[13px] text-muc-3">Đã huỷ: {r.ly_do_huy}</span> : dieuChinh ? <NutHop kieu="chu" nguy nhan="Huỷ buổi" tieuDe="Huỷ buổi đã làm" moTa="Hoàn lại 1 buổi vào thẻ." an={{ buoi_id: r.id, the_id: id }} nhanLuu="Huỷ buổi" truong={[{ ten: "ly_do", nhan: "Lý do", loai: "chu", batBuoc: true, rong: true }]} action={huyBuoi} /> : null) },
            ]} />
          </MucTrang>
        )}
        {buoiSh.length > 0 && (
          <MucTrang noi tieuDe={`Buổi đã làm thời SalonHero (${tongBuoiSh} buổi)`}>
            <Bang duLieu={buoiSh} khoa={(r) => r.id} cot={[
              { nhan: "Ngày", chinh: true, hienThi: (r) => <span className="tabular-nums">{ngayVN(r.hoa_don.ngay_hd)}</span> },
              { nhan: "Dịch vụ", hienThi: (r) => r.ten }, { nhan: "Buổi", hienThi: (r) => r.so_luong, phai: true },
              { nhan: "Người làm", hienThi: (r) => r.dong_nhan_vien.filter((x) => x.vai === "phuc_vu").map((x) => tenNv.get(x.nhan_vien_id) ?? "").filter(Boolean).join(", ") || tenGocSh.get(r.id)?.nguoi_lam || <span className="text-muc-3">Không ghi</span> },
              { nhan: "Tư vấn", hienThi: (r) => r.dong_nhan_vien.filter((x) => x.vai === "tu_van").map((x) => tenNv.get(x.nhan_vien_id) ?? "").filter(Boolean).join(", ") || tenGocSh.get(r.id)?.tu_van || "" },
              { nhan: "Hoá đơn", hienThi: (r) => <Link className="text-nhan-dam hover:underline" href={`/hoa-don/${r.hoa_don.id}`}>{r.hoa_don.sh_ma ?? r.hoa_don.ma}</Link> },
            ]} />
            <p className="mt-2 text-[12.5px] text-muc-3">Lịch sử chuyển từ SalonHero (dòng trừ thẻ trên hoá đơn cũ). Số buổi còn của thẻ đã tính các buổi này; mục này chỉ để tra, không trừ thêm.</p>
          </MucTrang>
        )}
        {t.loai === "lan" && (heKt ?? []).length > 0 && (
          <MucTrang noi tieuDe="Hẹn buổi kế tiếp">
            <Bang duLieu={heKt ?? []} khoa={(r) => r.id} cot={[
              { nhan: "Ngày hẹn", chinh: true, hienThi: (r) => ngayVN(r.ngay_hen) }, { nhan: "Nội dung", hienThi: (r) => r.noi_dung ?? "" },
              { nhan: "Người ghi", hienThi: (r) => tenNv.get(r.nguoi_id ?? "") ?? "" }, { nhan: "Ghi lúc", hienThi: (r) => ngayGioVN(r.tao_luc) },
            ]} />
          </MucTrang>
        )}
        {xemLich && (
          <MucTrang noi tieuDe="Lịch hẹn của khách">
            <Bang duLieu={dsLich} khoa={(r) => r.id} trong="Khách chưa có lịch hẹn nào." cot={[
              { nhan: "Giờ hẹn", chinh: true, hienThi: (r) => <span className="tabular-nums">{ngayGioVN(r.bat_dau)}{r.toi && <span className="ml-2 text-[12px] font-medium text-nhan-dam">Sắp tới</span>}</span> },
              { nhan: "Dịch vụ", hienThi: (r) => <span>{r.dich_vu_ten || (dvLich.get(r.id) ?? dvTuBuoi.get(r.id) ?? []).join(", ")}{lichCuaThe.has(r.id) && <span className="ml-2 inline-block rounded-tag bg-sac-luc-nen px-1.5 text-[12px] font-medium text-sac-luc">Đã trừ buổi thẻ này</span>}</span> },
              { nhan: "Người làm", hienThi: (r) => (nguoiLich.get(r.id) ?? []).join(", ") || tenNv.get(r.nhan_vien_id ?? "") || r.nhan_vien_ten || <span className="text-muc-3">Chưa ghi</span> },
              { nhan: "Trạng thái", hienThi: (r) => <span className={`inline-block rounded-tag px-2 py-0.5 text-[12px] font-medium ${MAU_TRANG_THAI[r.trang_thai]?.chip ?? "bg-giay-tram text-muc-2"}`}>{NHAN_TRANG_THAI[r.trang_thai] ?? r.trang_thai}</span> },
              { nhan: "", hienThi: (r) => { const d = ngayCuaIso(r.bat_dau); return <Link href={`/lich-hen?tu=${d}&den=${d}&ngay=${d}&cn=${r.chi_nhanh_id}&q=${encodeURIComponent(r.ma_dat_lich ?? "")}`} className="text-[13px] font-medium text-nhan-dam hover:underline">Mở lịch</Link>; } },
            ]} />
            <p className="mt-2 text-[12.5px] text-muc-3">10 lịch sắp tới và 10 lịch gần nhất của khách{nd.chiNhanhId ? " tại chi nhánh của bạn" : ""}, kèm mọi lịch đã trừ buổi của thẻ này.</p>
          </MucTrang>
        )}
        {(dsYc ?? []).length > 0 && (
          <MucTrang noi tieuDe="Yêu cầu điều chỉnh thẻ">
            {ycCho && <Bang duLieu={[ycCho]} khoa={(r) => r.id} cot={cotYc} />}
            {ycXuLy.length > 0 && (
              <details className={ycCho ? "mt-4 border-t border-vien pt-3" : ""}>
                <summary className="cursor-pointer text-[13px] font-semibold text-muc-2">Đã xử lý ({ycXuLy.length})</summary>
                <div className="mt-2"><Bang duLieu={ycXuLy} khoa={(r) => r.id} cot={cotYc} /></div>
              </details>
            )}
          </MucTrang>
        )}
        <MucTrang noi tieuDe="Lịch sử sửa thẻ">
          <Bang duLieu={dsSua} khoa={(r) => r.id} trong="Thẻ chưa được sửa lần nào." cot={[
            { nhan: "Lúc", chinh: true, hienThi: (r) => <span className="tabular-nums">{ngayGioVN(r.luc)}</span> },
            { nhan: "Người sửa", hienThi: (r) => tenNv.get(r.nguoiId ?? "") ?? "" },
            { nhan: "Việc", hienThi: (r) => r.viec },
            { nhan: "Thay đổi (cũ → mới)", hienThi: (r) => (
              <ul className="space-y-0.5">{r.thayDoi.map((d, i) => <li key={i} className="[overflow-wrap:anywhere]"><span className="text-muc-3">{d.truong}: </span>{d.cu !== null && <><span className="text-muc-3 line-through decoration-muc-3/60">{d.cu}</span> → </>}<span className="font-medium text-muc">{d.moi}</span></li>)}</ul>
            ) },
            { nhan: "Lý do", hienThi: (r) => r.lyDo ?? "" },
          ]} />
        </MucTrang>
        <MucTrang noi tieuDe="Lịch sử thẻ (sổ cái, chỉ thêm)">
          <Bang duLieu={so ?? []} khoa={(r) => String(r.id)} cot={[
            { nhan: "Lúc", hienThi: (r) => ngayGioVN(r.tao_luc) }, { nhan: "Việc", hienThi: (r) => NHAN_LOAI[r.loai] ?? r.loai }, { nhan: "Người ghi", hienThi: (r) => tenNv.get(r.nguoi_id ?? "") ?? "" }, { nhan: "Ghi chú", hienThi: (r) => r.ghi_chu ?? "" },
            { nhan: t.loai === "lan" ? "Buổi" : "Tiền", hienThi: (r) => (t.loai === "lan" ? (r.so_buoi > 0 ? `+${r.so_buoi}` : r.so_buoi) : (Number(r.so_tien) > 0 ? "+" : "") + tienVN(r.so_tien)), phai: true },
          ]} />
        </MucTrang>
      </div>
    </>
  );
}
