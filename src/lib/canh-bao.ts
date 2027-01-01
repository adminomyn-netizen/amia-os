import "server-only";
import { sb } from "@/lib/db";
import { congNgay, homNayHCM, ngayVN, tienVN } from "@/lib/dinh-dang";
import { demPhieuChuaXuatHd } from "@/lib/phieu-thu-xuat-hd";
import { coQuyen, type CoQuyen } from "@/lib/quyen";
import { layNhacCong } from "@/lib/nhac-cong";
import { demGoiYLichDenHan } from "@/lib/goi-y-lich";
import { themCanhBaoQuyDinh } from "@/lib/canh-bao-quy-dinh";
import { themCanhBaoCoc } from "@/lib/phieu-coc";
import { demPhieuChuaChot } from "@/lib/phieu-chua-chot";
import { canhBaoLeadSla } from "@/lib/canh-bao-lead-sla";
import { phanChuongYeuCauThe } from "@/lib/xin-dieu-chinh-the";
import { loiNhacTuan, thu2CuaTuan } from "@/lib/khach-no-den-han-tinh";
import { ghepChuongTraGop, nhanNhacTraGop } from "@/lib/tra-gop";

/** `ma` = loại việc (khoá trạng thái đã đọc/đã xoá của từng nhân viên). */
export type CanhBao = { ma: "lich" | "lichonl" | "phieu" | "phieu-buoi" | "the" | "no" | "kho" | "han" | "chuyen" | "xuatkhan" | "hdv" | "vb" | "hdld" | "ccvao" | "ccra" | "ccquen" | "luong" | "ccnguoi" | "cckhoa" | "ccnghi" | "klduyet" | "klhan" | "tomtat_tuan" | "tomtat_thang" | "tomtat_nam" | "tonam" | "tdyc" | "tduv" | "tdtin" | "knai" | "bchung" | "lead" | "leadnhac" | "leadsla" | "buoicho" | "buoidl" | "buoithieu" | "goiy" | "qdno" | "qdtra" | "qdgia" | "qdsk" | "coc" | "cocqua" | "coclich" | "bluu" | "qdmuon" | "canhbao" | "nhacno"; nhan: string; href: string };

/** Việc đang chờ người này xử lý (theo quyền và chi nhánh của họ): dùng cho chuông thông báo và Trang chủ. */
/** Cảnh báo nhân sự (hợp đồng lao động...) đã chuyển sang MSC Group OS: bỏ mọi mục trỏ vào /nhan-su. */
export async function layCanhBao(nd: CoQuyen & { chiNhanhId: string | null; nhanVienId?: string }): Promise<CanhBao[]> {
  return (await layCanhBaoGoc(nd)).filter((x) => !x.href?.startsWith("/nhan-su"));
}
async function layCanhBaoGoc(nd: CoQuyen & { chiNhanhId: string | null; nhanVienId?: string }): Promise<CanhBao[]> {
  const db = sb(), cn = nd.chiNhanhId, homNay = homNayHCM();
  const ra: CanhBao[] = [];
  const tu = new Date(`${homNay}T00:00:00+07:00`).toISOString(), den = new Date(`${congNgay(homNay, 1)}T00:00:00+07:00`).toISOString();
  const loc = <T extends { eq: (c: string, v: string) => T }>(q: T) => (cn ? q.eq("chi_nhanh_id", cn) : q);
  // Năm nhóm đếm, nhóm cảnh báo nâng cao, khiếu nại và nhắc chấm công/lương đều độc lập nhau: hỏi CÙNG LÚC (trước đây chạy nối đuôi 4 chặng), rồi ghép lại đúng thứ tự cũ.
  const rieng = async (f: (a: CanhBao[]) => Promise<void>) => { const a: CanhBao[] = []; await f(a); return a; };
  // Thẻ sắp hết + hàng dưới mức tối thiểu + tồn âm: MỘT lần gọi hàm dem_canh_bao_nhanh (0303) thay 3 câu đếm qua view (mỗi câu PostgREST tính view 2 lần).
  type Dem = { the_sap_het?: number; kho_duoi_muc?: number; kho_ton_am?: number };
  const pDem: Promise<Dem | null> = coQuyen(nd, "the.xem") || coQuyen(nd, "kho.xem")
    ? Promise.resolve(db.rpc("dem_canh_bao_nhanh", cn ? { p_cn: cn } : {})).then((r) => (r.data ?? {}) as Dem) : Promise.resolve(null);
  // Lịch khách tự đặt online (web đặt lịch AMIA = ONLINE, SalonHero = WEB) còn "Chưa xác nhận", mọi ngày sắp tới (chị Diệu Thuý 15/11/2026:
  // nhân sự phải thấy NGAY trong phần mềm để xác nhận, không cần bật thông báo đẩy). Nhãn kèm lịch mới nhất → có lịch mới là nhãn đổi = hiện lại "chưa đọc".
  const pOnl = coQuyen(nd, "lich.xem")
    ? loc(db.from("lich_hen").select("bat_dau, khach_id").in("nguon", ["ONLINE", "WEB"]).eq("trang_thai", "chua_xac_nhan").gte("bat_dau", new Date().toISOString()).order("tao_luc", { ascending: false }).limit(300))
    : null;
  // Phiếu vật tư theo buổi của ngày đã qua chưa chốt cuối ngày (chị Lâm 19/12/2026): chỉ người được chốt (như màn /phieu-cap). Chỉ đếm, lỗi thì bỏ qua.
  // Yêu cầu điều chỉnh thẻ (0443, kế toán 28/12/2026): gộp vào mục "the" (không thêm mã mới: ràng buộc thong_bao_trang_thai_ma_check). Lỗi thì bỏ qua.
  const pYc = layPhanYeuCauThe(nd).catch(() => null);
  // Nhắc khách nợ đến hạn (0476, Kế toán 29/12/2026): dòng pg_cron ghi lúc 08:00 thứ 2 cho chính người này, hiện suốt tuần đó. Chỉ đọc bảng, không tính lại nợ.
  const pNhacNo = nd.nhanVienId ? Promise.resolve(db.from("nhac_no_tuan").select("so_khach, tong").eq("nhan_vien_id", nd.nhanVienId).eq("tuan", thu2CuaTuan(homNay)).maybeSingle()).then((r) => r.data).catch(() => null) : Promise.resolve(null);
  // Kỳ trả góp đến hạn (0482): dòng pg_cron ghi 07:30 hằng ngày. Gộp vào mục "nhacno" (không thêm mã mới vì ràng buộc thong_bao_trang_thai_ma_check). Lỗi thì bỏ qua.
  const pTraGop = nhanNhacTraGop(db, nd, homNay).catch(() => "");
  const pTreo = coQuyen(nd, "phieu.cap") || coQuyen(nd, "phieu.doichieu") ? demPhieuChuaChot(cn).catch(() => null) : Promise.resolve(null);
  const [[lich, phieu, dem, no, phieuBuoi, buoiCho, buoiDl, buoiThieu], nangCao, khieuNai, nhacCong, lead, goiY, quyDinh] = await Promise.all([Promise.all([
    // Lịch chưa xác nhận từ hôm nay trở đi (trước 15/11/2026 chỉ đếm hôm nay → lịch nhân viên/online đặt cho ngày mai không ai thấy để xác nhận).
    coQuyen(nd, "lich.xem") ? loc(db.from("lich_hen").select("bat_dau, khach_id, nguon", { count: "exact" }).gte("bat_dau", tu).eq("trang_thai", "chua_xac_nhan").order("tao_luc", { ascending: false }).limit(300)) : null,
    coQuyen(nd, "phieu.xem") ? loc(db.from("phieu_cap").select("id", { count: "exact", head: true }).in("trang_thai", ["cho_cap", "da_cap"]).is("buoi_id", null)) : null,
    pDem,
    // Quầy (Thu ngân / Lễ tân, "no.thu", không còn số tổng từ 24/12/2026) vẫn được nhắc SỐ hoá đơn còn nợ để thu; tổng tiền nợ cả cơ sở chỉ cho "baocao.tien_tong".
    coQuyen(nd, "baocao.tien_tong") || coQuyen(nd, "no.thu") ? loc(db.from("hoa_don").select("con_no").eq("trang_thai", "hoan_thanh").gt("con_no", 0)) : null,
    // Phiếu vật tư theo buổi (0310) chưa được chuyên viên trị liệu xác nhận: chốt cuối ngày sẽ bỏ qua.
    coQuyen(nd, "phieu.nhan") ? loc(db.from("phieu_cap").select("id", { count: "exact", head: true }).eq("trang_thai", "cho_cap").not("buoi_id", "is", null).is("xac_nhan_luc", null)) : null,
    // Khách thu ngân vừa chuyển cho chính người này (0321), chưa bắt đầu làm.
    // Khách thu ngân chuyển cho CHÍNH mình: không cần quyền xem thẻ (chị Diệu Thuý 17/11/2026: tài khoản chuyên viên trị liệu không có "the.xem" nên chuông không hiện mục này).
    nd.nhanVienId ? db.from("buoi_cho_lam").select("khach_id, chuyen_luc", { count: "exact" }).contains("nv_ids", [nd.nhanVienId]).or(`trang_thai.eq.cho_lam,and(trang_thai.eq.dang_lam,bat_dau_luc.gte.${new Date(Date.now() - 2 * 3600e3).toISOString()},chuyen_luc.gte.2026-11-16T17:00:00Z)`).order("chuyen_luc", { ascending: false }).limit(1) : null, // gồm cả lượt thu ngân đã bấm Bắt đầu hộ (đang làm dưới 2 giờ; quá 2 giờ thì chuông buoidl nhắc bấm xong) — Bích 21/11/2026 không thấy đơn vì lượt vào luôn trạng thái đang làm
    // Đã bấm Bắt đầu làm quá 2 tiếng mà chưa bấm "Đã làm xong" → thẻ khách CHƯA trừ buổi (17/11/2026: 48 lượt 15–16/11 kẹt ở đây).
    nd.nhanVienId ? db.from("buoi_cho_lam").select("id", { count: "exact", head: true }).contains("nv_ids", [nd.nhanVienId]).eq("trang_thai", "dang_lam").lt("bat_dau_luc", new Date(Date.now() - 2 * 3600e3).toISOString()).gte("chuyen_luc", "2026-11-16T17:00:00Z") : null, // lượt trước 17/11 thu ngân đã trừ trên SalonHero → không nhắc bấm xong (trừ đôi)
    // Quản lý (chị Diệu Thuý 17/11/2026: "lỡ làm mà không tích thì sao"): lượt hôm nay chuyên viên bấm Kết thúc khi chưa tích đủ bước quy trình/vật tư (0339).
    nd.vaiTro === "quan_ly" || nd.vaiTro === "chu" ? loc(db.from("buoi_cho_lam").select("buoc_xong, buoc_tong").eq("trang_thai", "xong").gte("xong_luc", tu).lt("xong_luc", den).not("buoc_tong", "is", null)) : null,
  ]), rieng((a) => themCanhBaoNangCao(nd, a, homNay, pDem.then((d) => d?.kho_ton_am ?? 0))), rieng((a) => themCanhBaoKhieuNai(nd, a)), layNhacCong(nd, homNay), rieng((a) => themCanhBaoLead(nd, a)),
    // Gợi ý lịch hẹn theo dịch vụ (chị Diệu Thuý 18/11/2026: "hiện thông báo sắp tới lịch"): khách đến hạn hôm nay / quá hạn chưa xử lý, cho người đặt được lịch.
    coQuyen(nd, "lich.sua") ? demGoiYLichDenHan(cn) : Promise.resolve(0),
    // Đặc tả CRM 02/12/2026: nợ nhóm 3–4, đơn trả trước thiếu, bán dưới giá tối thiểu, khách chưa khai sức khoẻ (lỗi thì bỏ qua, không làm hỏng chuông).
    rieng(async (a) => { await Promise.all([themCanhBaoQuyDinh(nd, a, homNay).catch(() => undefined), themCanhBaoCoc(nd, a, homNay).catch(() => undefined)]); })]);
  const the = coQuyen(nd, "the.xem") ? { count: dem?.the_sap_het ?? 0 } : null, kho = coQuyen(nd, "kho.xem") ? { count: dem?.kho_duoi_muc ?? 0 } : null;
  // Lịch online đã có mục riêng "lichonl" → mục này chỉ đếm lịch đặt tại quầy / nhân viên tạo.
  const dsLich = ((lich?.data ?? []) as { bat_dau: string; khach_id: string | null; nguon: string | null }[]).filter((l) => !["ONLINE", "WEB"].includes(l.nguon ?? ""));
  if (dsLich.length) {
    const homNayN = dsLich.filter((l) => l.bat_dau < den).length, moi = dsLich[0];
    const { data: kh } = moi.khach_id ? await db.from("khach_hang").select("ho_ten").eq("id", moi.khach_id).maybeSingle() : { data: null };
    const luc = new Date(moi.bat_dau).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" });
    const xa = new Date(Math.max(...dsLich.map((l) => Date.parse(l.bat_dau))) + 7 * 3600e3).toISOString().slice(0, 10);
    ra.push({ ma: "lich", nhan: `${dsLich.length} lịch chưa xác nhận từ hôm nay (hôm nay ${homNayN} · mới nhất: ${kh?.ho_ten ?? "khách"} · ${luc})`, href: `/lich-hen?tt=chua_xac_nhan&tu=${homNay}&den=${xa < homNay ? homNay : xa > congNgay(homNay, 30) ? congNgay(homNay, 30) : xa}` });
  }
  const onl = ((await pOnl)?.data ?? []) as { bat_dau: string; khach_id: string | null }[];
  if (onl.length) {
    const moi = onl[0];
    const { data: kh } = moi.khach_id ? await db.from("khach_hang").select("ho_ten").eq("id", moi.khach_id).maybeSingle() : { data: null };
    const luc = new Date(moi.bat_dau).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" });
    const denNgay = new Date(Math.max(...onl.map((l) => Date.parse(l.bat_dau))) + 7 * 3600e3).toISOString().slice(0, 10);
    ra.push({ ma: "lichonl", nhan: `${onl.length} lịch khách đặt online chờ xác nhận (mới nhất: ${kh?.ho_ten ?? "khách"} · ${luc})`, href: `/lich-hen?tt=chua_xac_nhan&tu=${homNay}&den=${denNgay < homNay ? homNay : denNgay}` });
  }
  if ((phieu?.count ?? 0) > 0) ra.push({ ma: "phieu", nhan: `${phieu!.count} phiếu cấp vật tư đang chờ kho cấp hoặc Chuyên viên trị liệu nhận`, href: "/phieu-cap" });
  if ((buoiCho?.count ?? 0) > 0) {
    // Kèm khách mới nhất + giờ chuyển: có khách mới là nhãn đổi → chuông hiện lại "chưa đọc", hộp nổi + "ting" (trước 16/11/2026 chỉ có số, số không đổi thì không báo).
    const moi = (buoiCho!.data ?? [])[0] as { khach_id: string; chuyen_luc: string } | undefined;
    const { data: kh } = moi ? await db.from("khach_hang").select("ho_ten").eq("id", moi.khach_id).maybeSingle() : { data: null };
    const luc = moi ? new Date(moi.chuyen_luc).toLocaleTimeString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit" }) : "";
    ra.push({ ma: "buoicho", nhan: `${buoiCho!.count} khách thu ngân chuyển cho bạn (chờ làm hoặc đang làm)${moi ? ` (mới nhất: ${kh?.ho_ten ?? "khách"} · ${luc})` : ""}`, href: "/the/cho-lam?tab=toi" });
  }
  if ((buoiDl?.count ?? 0) > 0) ra.push({ ma: "buoidl", nhan: `${buoiDl!.count} khách bạn đã bắt đầu làm nhưng chưa bấm "Đã làm xong" (thẻ chưa trừ buổi)`, href: "/the/cho-lam?tab=toi" });
  const soThieu = ((buoiThieu?.data ?? []) as { buoc_xong: number | null; buoc_tong: number | null }[]).filter((r) => (r.buoc_xong ?? 0) < (r.buoc_tong ?? 0)).length;
  if (soThieu > 0) ra.push({ ma: "buoithieu", nhan: `${soThieu} lượt hôm nay chuyên viên trị liệu bấm Kết thúc khi CHƯA tích đủ bước quy trình / vật tư`, href: "/the/cho-lam?tab=chi_nhanh" });
  // Chung mã "phieu-buoi" với nhắc chốt cuối ngày: ràng buộc thong_bao_trang_thai_ma_check chỉ nhận các mã có sẵn, thêm mã mới thì "đọc hết" lỗi cả lô.
  const treo = await pTreo;
  const nhanTreo = treo && treo.tong > 0 ? `${treo.tong} phiếu vật tư theo buổi từ hôm qua trở về trước còn mở, chưa xuất kho (${treo.theoNgay.length} ngày, gần nhất ${treo.theoNgay[0].ngay.split("-").reverse().join("/")})` : "";
  const nhanXn = (phieuBuoi?.count ?? 0) > 0 ? `${phieuBuoi!.count} phiếu vật tư theo buổi chờ Chuyên viên trị liệu kiểm và xác nhận (xác nhận là xuất kho)` : "";
  if (nhanXn || nhanTreo) ra.push({ ma: "phieu-buoi", nhan: [nhanXn, nhanTreo].filter(Boolean).join(" · "), href: nhanTreo ? `/phieu-cap?tab=chot&ngay=${treo!.theoNgay[0].ngay}` : "/phieu-cap?tab=chot" });
  const yc = await pYc, nhanSapHet = (the?.count ?? 0) > 0 ? `${the!.count} thẻ liệu trình sắp hết buổi (nhắc khách mua tiếp)` : "";
  if (yc || nhanSapHet) ra.push({ ma: "the", nhan: [yc?.nhan, nhanSapHet].filter(Boolean).join(" · "), href: yc?.href ?? "/the" });
  const dsNo = (no?.data ?? []) as { con_no: number }[];
  if (dsNo.length > 0) ra.push({ ma: "no", nhan: coQuyen(nd, "baocao.tien_tong") ? `${dsNo.length} hoá đơn còn nợ, tổng ${tienVN(dsNo.reduce((s, r) => s + Number(r.con_no), 0))}` : `${dsNo.length} hoá đơn còn nợ cần thu`, href: "/bao-cao?tab=no" });
  if ((kho?.count ?? 0) > 0) ra.push({ ma: "kho", nhan: `${kho!.count} mặt hàng dưới mức tồn tối thiểu`, href: "/kho?thieu=1" });
  if (goiY > 0) ra.push({ ma: "goiy", nhan: `${goiY} khách đến hạn liệu trình (buổi kế tiếp / tái khám) hôm nay hoặc đã quá hạn mà chưa có lịch`, href: "/lich-hen/goi-y?truoc=0" });
  const nhacNo = await pNhacNo;
  if (nhacNo && nhacNo.so_khach > 0) ra.push({ ma: "nhacno", nhan: loiNhacTuan(nhacNo.so_khach, tienVN(nhacNo.tong)), href: "/khach-no-cua-toi" });
  ghepChuongTraGop(ra, await pTraGop);
  ra.push(...nangCao, ...khieuNai, ...lead, ...quyDinh);
  ra.unshift(...nhacCong);
  return ra;
}

/** Yêu cầu điều chỉnh thẻ: chờ người này duyệt (có the.dieuchinh, trong chi nhánh, trừ yêu cầu của chính mình) + kết quả yêu cầu của chính người này trong 24 giờ. */
async function layPhanYeuCauThe(nd: CoQuyen & { chiNhanhId: string | null; nhanVienId?: string }) {
  const db = sb(), cot = "ma, the_id, loai, han_moi, xin_luc, nguoi_xin_id, nguoi_duyet_id, trang_thai, duyet_luc, ly_do_tu_choi";
  let qCho = coQuyen(nd, "the.dieuchinh") ? db.from("the_yeu_cau_dieu_chinh").select(cot).eq("trang_thai", "cho_duyet").order("xin_luc", { ascending: false }).limit(50) : null;
  if (qCho && nd.chiNhanhId) qCho = qCho.eq("chi_nhanh_id", nd.chiNhanhId);
  if (qCho && nd.nhanVienId && nd.vaiTro !== "ky_thuat") qCho = qCho.neq("nguoi_xin_id", nd.nhanVienId);
  const qKq = nd.nhanVienId ? db.from("the_yeu_cau_dieu_chinh").select(cot).eq("nguoi_xin_id", nd.nhanVienId).in("trang_thai", ["da_duyet", "tu_choi"])
    .gte("duyet_luc", new Date(Date.now() - 24 * 3600e3).toISOString()).order("duyet_luc", { ascending: false }).limit(5) : null;
  const [cho, kq] = await Promise.all([qCho, qKq]);
  const dsCho = cho?.data ?? [], dsKq = kq?.data ?? [];
  if (!dsCho.length && !dsKq.length) return null;
  const ids = [...new Set([dsCho[0]?.nguoi_xin_id, dsKq[0]?.nguoi_duyet_id].filter((x): x is string => !!x))];
  const { data: nv } = ids.length ? await db.from("nhan_vien").select("id, ho_ten").in("id", ids) : { data: [] };
  const ten = new Map((nv ?? []).map((n) => [n.id, n.ho_ten as string]));
  return phanChuongYeuCauThe(dsCho.map((y) => ({ ...y, nguoi: ten.get(y.nguoi_xin_id) ?? null })), dsKq.map((y) => ({ ...y, nguoi: ten.get(y.nguoi_duyet_id ?? "") ?? null })));
}

/** Hộp Lead (0313): "N lead chưa ai nhận" (như cảnh báo Dashboard của BeDental) và nhắc việc lead đã đến giờ của chính người này. */
async function themCanhBaoLead(nd: CoQuyen & { chiNhanhId: string | null; nhanVienId?: string }, ra: CanhBao[]) {
  // Lead "Mới" quá SLA (0430): người giữ lead, người theo dõi chi nhánh, vai Chủ. Không nằm sau điều kiện lead.xu_ly; lỗi thì bỏ qua, không hỏng chuông.
  const pSla = canhBaoLeadSla(nd).catch(() => null);
  if (!coQuyen(nd, "lead.xu_ly")) { const sla = await pSla; if (sla) ra.push(sla); return; }
  const db = sb();
  let qLead = db.from("lead").select("id", { count: "exact", head: true }).is("owner_id", null).eq("ket_qua", "open").not("trang_thai_phan_bo", "in", "(lead_trung,khong_hop_le)");
  if (nd.chiNhanhId) qLead = qLead.eq("chi_nhanh_id", nd.chiNhanhId);
  const [chua, nhac] = await Promise.all([
    qLead,
    nd.nhanVienId ? db.from("lead_nhac").select("id", { count: "exact", head: true }).eq("nhac_cho_id", nd.nhanVienId).eq("trang_thai", "cho").lte("nhac_luc", new Date().toISOString()) : null,
  ]);
  if ((chua.count ?? 0) > 0) ra.push({ ma: "lead", nhan: `${chua.count} lead chưa ai nhận`, href: "/marketing/lead?pt=chua&kq=open" });
  if ((nhac?.count ?? 0) > 0) ra.push({ ma: "leadnhac", nhan: `${nhac!.count} nhắc việc lead đã đến giờ`, href: "/marketing/lead?nh=qua_han" });
  const sla = await pSla;
  if (sla) ra.push(sla);
}

/** Cảnh báo kho nâng cao, hoá đơn đầu vào, văn bản và hợp đồng lao động (mỗi loại chỉ hỏi khi người này có quyền). */
async function themCanhBaoNangCao(nd: CoQuyen & { chiNhanhId: string | null }, ra: CanhBao[], homNay: string, pTonAm: Promise<number>) {
  const db = sb(), cn = nd.chiNhanhId;
  // Cảnh báo ĐỎ đang mở ở bảng canh_bao (0431). Lỗi đọc thì count null = không hiện mục.
  const demDo = () => {
    let q = db.from("canh_bao").select("id", { count: "exact", head: true }).eq("trang_thai", "mo").eq("muc_do", "do");
    if (cn) q = q.or(`chi_nhanh_id.eq.${cn},chi_nhanh_id.is.null`);
    if (!coQuyen(nd, "gia_von.xem")) q = q.neq("loai", "nhap_gia_lech");
    if (nd.vaiTro !== "chu") q = q.neq("mang", "noi_bo"); // đối chiếu tiền (0436): chuông chỉ đếm cho Chủ; Kế toán trưởng xem ở màn Cảnh báo
    return q;
  };
  const [han, chuyen, xk, hdv, vbHet, vbCho, hd, tonAm, cbDo, xuatHd] = await Promise.all([
    coQuyen(nd, "kho.xem") ? (cn ? db.from("v_ton_lo").select("san_pham_id", { count: "exact", head: true }).eq("chi_nhanh_id", cn) : db.from("v_ton_lo").select("san_pham_id", { count: "exact", head: true })).gt("con_lai", 0).lte("han_dung", congNgay(homNay, 30)) : null,
    coQuyen(nd, "kho.xem") ? db.from("phieu_chuyen_kho").select("id, trang_thai, den_chi_nhanh_id, han_nhan").in("trang_thai", ["dang_chuyen", "cho_xu_ly_chenh_lech"]) : null,
    coQuyen(nd, "kho.duyet") ? (cn ? db.from("phieu_xuat_khan").select("id", { count: "exact", head: true }).eq("chi_nhanh_id", cn) : db.from("phieu_xuat_khan").select("id", { count: "exact", head: true })).eq("trang_thai", "cho_hau_kiem") : null,
    coQuyen(nd, "quy.ghi") ? db.from("hoa_don_dau_vao").select("id", { count: "exact", head: true }).eq("trang_thai", "cho_hoa_don").lt("han_nhan", homNay) : null,
    coQuyen(nd, "vb.xem") ? db.from("van_ban").select("id", { count: "exact", head: true }).eq("trang_thai", "da_ky").lte("hieu_luc_den", congNgay(homNay, 30)) : null,
    coQuyen(nd, "vb.duyet") ? db.from("van_ban").select("id", { count: "exact", head: true }).eq("trang_thai", "cho_duyet") : null,
    coQuyen(nd, "cong.xem") ? db.from("hd_lao_dong").select("nhan_vien_id, giai_doan, den_ngay") : null,
    coQuyen(nd, "kho.xem") ? pTonAm.then((count) => ({ count })) : null, // tồn âm: đếm chung trong dem_canh_bao_nhanh
    coQuyen(nd, "kho.xem") ? demDo() : null,
    coQuyen(nd, "hd.ke_toan") ? demPhieuChuaXuatHd(nd).catch(() => null) : null,
  ]);
  if ((tonAm?.count ?? 0) > 0) ra.push({ ma: "tonam", nhan: `${tonAm!.count} mặt hàng tồn kho đang ÂM (sổ kho sai): kiểm kê hoặc điều chỉnh`, href: "/danh-muc?tab=ra-soat&loai=ton_am" });
  if ((cbDo?.count ?? 0) > 0) ra.push({ ma: "canhbao", nhan: `${cbDo!.count} cảnh báo đỏ đang mở`, href: "/canh-bao?muc=do" });
  if ((han?.count ?? 0) > 0) ra.push({ ma: "han", nhan: `${han!.count} lô vật tư hết hạn trong 30 ngày hoặc đã quá hạn`, href: "/kho?tab=han" });
  const ck = ((chuyen?.data ?? []) as { trang_thai: string; den_chi_nhanh_id: string; han_nhan: string }[]).filter((c) => (!cn || c.den_chi_nhanh_id === cn) && (c.trang_thai === "cho_xu_ly_chenh_lech" || new Date(c.han_nhan).getTime() < Date.now()));
  if (ck.length > 0) ra.push({ ma: "chuyen", nhan: `${ck.length} phiếu chuyển kho quá 24 giờ chưa nhận hoặc đang chờ xử lý chênh lệch`, href: "/kho/chuyen-kho" });
  if ((xk?.count ?? 0) > 0) ra.push({ ma: "xuatkhan", nhan: `${xk!.count} phiếu xuất khẩn cấp chờ hậu kiểm`, href: "/kho/xu-ly?tab=xuat-khan" });
  // Phiếu thu TCB/VCB chưa xuất hoá đơn VAT (Kế toán 29/12/2026): gộp vào mục "hdv" (cùng nhóm Hoá đơn, không thêm mã mới vì ràng buộc thong_bao_trang_thai_ma_check).
  const nhanHdv = (hdv?.count ?? 0) > 0 ? `${hdv!.count} khoản “hoá đơn chưa về” đã quá hạn` : "";
  const nhanXuat = xuatHd ? `${xuatHd.n} phiếu thu TCB/VCB chưa xuất hoá đơn (sớm nhất ngày ${ngayVN(xuatHd.ngay)})` : "";
  if (nhanHdv || nhanXuat) ra.push({ ma: "hdv", nhan: [nhanXuat, nhanHdv].filter(Boolean).join(" · "), href: nhanXuat ? `/tai-chinh/can-xuat-hoa-don?tab=chua&ngay=${xuatHd!.ngay}` : "/tai-chinh/hoa-don-dau-vao" });
  const nVb = (vbHet?.count ?? 0) + (vbCho?.count ?? 0);
  if (nVb > 0) ra.push({ ma: "vb", nhan: `${nVb} văn bản chờ duyệt hoặc sắp hết hạn`, href: "/van-ban/danh-sach?tab=can-xu-ly" });
  if (hd?.data) {
    const rows = hd.data as { nhan_vien_id: string; giai_doan: string; den_ngay: string | null }[], thu = ["thu_viec", "hdld_1", "hdld_2", "kxd"];
    const moiNhat = new Map<string, (typeof rows)[number]>();
    for (const r of rows) { const c = moiNhat.get(r.nhan_vien_id); if (!c || thu.indexOf(r.giai_doan) > thu.indexOf(c.giai_doan)) moiNhat.set(r.nhan_vien_id, r); }
    const sap = [...moiNhat.values()].filter((r) => r.giai_doan !== "kxd" && r.den_ngay && r.den_ngay <= congNgay(homNay, 45)).length;
    if (sap > 0) ra.push({ ma: "hdld", nhan: `${sap} hợp đồng lao động sắp hết hạn hoặc đã hết hạn`, href: "/nhan-su/hop-dong" });
  }
}

/** Khiếu nại đang xử lý (người ghi nhận/xử lý/duyệt) và biến chứng chưa đóng (bác sĩ, lãnh đạo): biến chứng luôn báo, không có SLA nào làm nó chậm đi. */
async function themCanhBaoKhieuNai(nd: CoQuyen & { chiNhanhId: string | null }, ra: CanhBao[]) {
  const db = sb(), cn = nd.chiNhanhId;
  const xemKn = coQuyen(nd, "kn.ghi") || coQuyen(nd, "kn.duyet"), xemBc = coQuyen(nd, "bc.xu_ly") || coQuyen(nd, "kn.duyet");
  const loc = <T extends { eq: (c: string, v: string) => T }>(q: T) => (cn ? q.eq("chi_nhanh_id", cn) : q);
  const [kn, bc] = await Promise.all([
    xemKn ? loc(db.from("khieu_nai").select("trang_thai").in("trang_thai", ["moi", "cho_duyet", "da_duyet"]).limit(500)) : null,
    xemBc ? loc(db.from("bien_chung").select("trang_thai").neq("trang_thai", "dong").limit(500)) : null,
  ]);
  const dsBc = (bc?.data ?? []) as { trang_thai: string }[];
  if (dsBc.length > 0) { const moi = dsBc.filter((x) => x.trang_thai === "moi").length; ra.push({ ma: "bchung", nhan: `${dsBc.length} ca biến chứng chưa đóng${moi ? `, ${moi} ca chờ bác sĩ` : ""}`, href: "/khieu-nai?tab=bien-chung" }); }
  const dsKn = (kn?.data ?? []) as { trang_thai: string }[];
  if (dsKn.length > 0) { const cho = coQuyen(nd, "kn.duyet") ? dsKn.filter((x) => x.trang_thai === "cho_duyet").length : 0; ra.push({ ma: "knai", nhan: `${dsKn.length} khiếu nại đang xử lý${cho ? `, ${cho} chờ duyệt phương án` : ""}`, href: "/khieu-nai" }); }
}
