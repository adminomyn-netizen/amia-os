// Báo cáo vận hành Marketing (đặc tả mục 10) — hàm THUẦN dựng bảng từ dữ liệu đã đọc (dùng chung cho trang và nút xuất CSV / XLSX, để số khớp nhau).
// Số liệu tự tổng hợp; chỉ số quảng cáo lấy từ module có sẵn; thiếu nguồn ghi "N/A", không suy diễn lead / doanh thu.
import {
  CHI_TIEU_TRONG, KQ_BAN_GIAO, LOAI_VIEC, TT_VIEC, chuPhanTram, congNo, cong, dongHieuLuc, khoangKy, phanTramDat, quaHan, taiCongViec, thucTeThang, tienDoChienDich,
  tongHangMuc, tyLeDungHan, TT_CON_LAM, type ChiTieuThang, type DongSo, type SuKienChan, type TrangThaiViec, type ViecGon,
} from "@/lib/mkt-quan-tri";

export const TAB_BC = { ngay: "Ngày", tuan: "Tuần", thang: "Tháng", chien_dich: "Chiến dịch", outsource: "Outsource" } as const;
export type TabBc = keyof typeof TAB_BC;
export const laTabBc = (v: unknown): v is TabBc => typeof v === "string" && v in TAB_BC;

export type CotBc = { nhan: string; khoa: string; so?: boolean; tien?: boolean; rong?: number };
export type BangBc = { ten: string; cot: CotBc[]; dong: Record<string, string | number | null>[]; trong?: string };
export type ViecBc = ViecGon & { ma: string; tieu_de: string; loai: string; kenh: string | null; chien_dich_id: string | null; hang_muc_id: string | null; bat_buoc: boolean; tao_luc: string };
export type DuLieuBc = {
  tu: string; den: string; bay: number; coBang: boolean; xemTien: boolean;
  viec: ViecBc[]; so: (DongSo & { tao_luc: string })[]; chan: Map<string, SuKienChan>; kpi: (ChiTieuThang & { nguoi_id: string })[]; thang: string;
  ten: Map<string, string>; tenCd: Map<string, string>;
  chienDich: { id: string; ten: string; kenh: string | null; ngan_sach: number; trang_thai: string; kpi_mo_ta?: string | null; kpi_muc_tieu?: number | null; kpi_don_vi?: string | null }[];
  chiPhi: { ngay: string; chien_dich_id: string; chi_phi: number; click: number; hien_thi: number }[]; lead: { chien_dich_id: string | null }[];
  hangMuc: { id: string; chien_dich_id: string; trong_so: number | null }[];
  keHoachTuanSau: { ma: string; tieu_de: string; loai: string; ngay: string | null; nguoi_lam_id: string | null; ke_hoach: string }[];
  os: { hopDong: { id: string; ma: string; ten: string; doi_tac: string; gia_tri: number | null }[]; hangMuc: { id: string; hop_dong_id: string; loai: string; don_vi: string; so_luong_cam_ket: number }[]; banGiao: { hang_muc_id: string; so_luong: number; so_luong_nghiem_thu: number | null; ket_qua: string }[]; thanhToan: { hop_dong_id: string; so_tien: number; trang_thai: string }[]; coBang: boolean };
};

const NA = "N/A";
const ngayVn = (d: string | null | undefined) => (d ? d.slice(0, 10).split("-").reverse().join("/") : "");
const ngayCua = (iso: string) => new Date(Date.parse(iso) + 7 * 3_600_000).toISOString().slice(0, 10);
const tenLoai = (l: string) => LOAI_VIEC[l as keyof typeof LOAI_VIEC] ?? l;
/** Vai trò sản xuất theo loại việc (đặc tả 7): Content viết bài / kịch bản / ads, Designer ảnh / KV / POSM, Editor video. */
export const vaiTroCua = (loai: string) => (loai === "design" || loai === "posm" ? "Designer" : loai === "video" ? "Editor" : loai === "content" || loai === "ads" ? "Content" : "Khác");
const COT_VIEC: CotBc[] = [{ nhan: "Nhóm", khoa: "nhom" }, { nhan: "Mã", khoa: "ma" }, { nhan: "Việc", khoa: "tieu_de", rong: 40 }, { nhan: "Loại", khoa: "loai" }, { nhan: "Phụ trách", khoa: "nguoi", rong: 22 }, { nhan: "Hạn", khoa: "han" }, { nhan: "Trạng thái", khoa: "trang_thai", rong: 22 }, { nhan: "Ghi chú", khoa: "ghi_chu", rong: 40 }];
const dongViec = (d: DuLieuBc, v: ViecBc, nhom: string, ghiChu = "") => ({ nhom, ma: v.ma, tieu_de: v.tieu_de, loai: tenLoai(v.loai), nguoi: v.nguoi_lam_id ? d.ten.get(v.nguoi_lam_id) ?? "" : "Chưa giao", han: ngayVn(v.han), trang_thai: TT_VIEC[v.trang_thai]?.ten ?? v.trang_thai, ghi_chu: ghiChu });
const trongKhoang = (iso: string | null | undefined, tu: string, den: string) => !!iso && ngayCua(iso) >= tu && ngayCua(iso) <= den;

/** Tóm tắt số của tab (dòng chỉ số đầu trang). */
export type TomTat = { nhan: string; so: string }[];

export function dungBaoCao(tab: TabBc, d: DuLieuBc): { tomTat: TomTat; bang: BangBc[] } {
  const chuaBat = "Chưa có dữ liệu, chờ bật phân hệ Quản trị Marketing (migration 0486).";
  if (tab === "ngay") {
    const denHan = d.viec.filter((v) => v.han && v.han >= d.tu && v.han <= d.den && v.trang_thai !== "huy");
    const xong = d.viec.filter((v) => trongKhoang(v.hoan_thanh_luc, d.tu, d.den) || (v.trang_thai === "da_duyet" && trongKhoang(v.duyet_luc, d.tu, d.den)));
    const ton = d.viec.filter((v) => TT_CON_LAM.includes(v.trang_thai as TrangThaiViec));
    const qh = d.viec.filter((v) => quaHan(v, d.bay)), cho = d.viec.filter((v) => v.trang_thai === "cho_duyet"), vuong = d.viec.filter((v) => d.chan.has(v.id) && v.trang_thai !== "huy");
    return {
      tomTat: d.coBang ? [{ nhan: "Đến hạn", so: String(denHan.length) }, { nhan: "Hoàn thành", so: String(xong.length) }, { nhan: "Tồn đọng", so: String(ton.length) }, { nhan: "Quá hạn", so: String(qh.length) }, { nhan: "Chờ duyệt", so: String(cho.length) }, { nhan: "Vướng mắc", so: String(vuong.length) }] : [],
      bang: [{ ten: "Việc trong ngày", cot: COT_VIEC, trong: d.coBang ? "Không có việc." : chuaBat, dong: [
        ...denHan.map((v) => dongViec(d, v, "Đến hạn")), ...xong.map((v) => dongViec(d, v, "Hoàn thành")), ...qh.map((v) => dongViec(d, v, "Quá hạn")),
        ...cho.map((v) => dongViec(d, v, "Chờ duyệt")), ...vuong.map((v) => dongViec(d, v, "Vướng mắc", d.chan.get(v.id)?.ly_do ?? "")), ...ton.filter((v) => !qh.includes(v) && !cho.includes(v)).map((v) => dongViec(d, v, "Tồn đọng")),
      ] }],
    };
  }
  if (tab === "tuan") {
    const so = d.so.filter((x) => trongKhoang(x.tao_luc, d.tu, d.den));
    const hl = dongHieuLuc(so);
    const vaiTro = new Map<string, { sl: number; viec: number }>();
    const loaiTheoViec = new Map(d.viec.map((v) => [v.id, v.loai]));
    for (const x of hl) { const k = vaiTroCua(loaiTheoViec.get(x.viec_id) ?? "khac"); const c = vaiTro.get(k) ?? { sl: 0, viec: 0 }; c.sl += Number(x.so_luong); c.viec++; vaiTro.set(k, c); }
    const nguoi = [...new Set(d.viec.map((v) => v.nguoi_lam_id).filter((x): x is string => !!x))];
    const dh = tyLeDungHan(so);
    return {
      tomTat: d.coBang ? [{ nhan: "Sản lượng nghiệm thu", so: String(hl.reduce((s, x) => s + Number(x.so_luong), 0)) }, { nhan: "Đúng hạn", so: dh == null ? NA : `${dh}%` }, { nhan: "Dòng kế hoạch tuần sau", so: String(d.keHoachTuanSau.length) }] : [],
      bang: [
        { ten: "Sản lượng theo vai trò", cot: [{ nhan: "Vai trò", khoa: "vai" }, { nhan: "Việc nghiệm thu", khoa: "viec", so: true }, { nhan: "Sản lượng", khoa: "sl", so: true }], trong: d.coBang ? "Chưa có nghiệm thu trong kỳ." : chuaBat, dong: [...vaiTro.entries()].map(([vai, c]) => ({ vai, viec: c.viec, sl: c.sl })) },
        { ten: "Đúng hạn và tải việc", cot: [{ nhan: "Nhân sự", khoa: "nguoi", rong: 24 }, { nhan: "Nghiệm thu", khoa: "nt", so: true }, { nhan: "Đúng hạn", khoa: "dh" }, { nhan: "Giờ còn lại", khoa: "gio", so: true }, { nhan: "Tải việc", khoa: "tai" }], trong: d.coBang ? "Không có việc." : chuaBat,
          dong: nguoi.map((n) => {
            const cua = so.filter((x) => x.nguoi_id === n), t = tyLeDungHan(cua), gio = d.viec.filter((v) => v.nguoi_lam_id === n && TT_CON_LAM.includes(v.trang_thai as TrangThaiViec)).reduce((s, v) => s + Number(v.gio_du_kien ?? 0), 0);
            const tai = taiCongViec(gio, d.kpi.find((k) => k.nguoi_id === n)?.gio_kha_dung ?? null);
            return { nguoi: d.ten.get(n) ?? "", nt: dongHieuLuc(cua).length, dh: t == null ? NA : `${t}%`, gio, tai: tai == null ? NA : `${tai}%` };
          }) },
        { ten: "Kế hoạch tuần sau", cot: [{ nhan: "Kế hoạch", khoa: "kh" }, { nhan: "Dòng", khoa: "ma" }, { nhan: "Nội dung", khoa: "tieu_de", rong: 40 }, { nhan: "Loại", khoa: "loai" }, { nhan: "Ngày", khoa: "ngay" }, { nhan: "Nhân sự", khoa: "nguoi" }], trong: d.coBang ? "Chưa có kế hoạch tuần sau." : chuaBat,
          dong: d.keHoachTuanSau.map((k) => ({ kh: k.ke_hoach, ma: k.ma, tieu_de: k.tieu_de, loai: tenLoai(k.loai), ngay: ngayVn(k.ngay), nguoi: k.nguoi_lam_id ? d.ten.get(k.nguoi_lam_id) ?? "" : "Chưa giao" })) },
      ],
    };
  }
  if (tab === "thang") {
    const nguoi = [...new Set([...d.kpi.map((k) => k.nguoi_id), ...d.so.filter((x) => x.thang === d.thang).map((x) => x.nguoi_id)])];
    const daChi = new Map<string, number>(), theoKenh = new Map<string, { chi: number; click: number; lead: number }>();
    const cdTheoId = new Map(d.chienDich.map((c) => [c.id, c]));
    for (const r of d.chiPhi) { daChi.set(r.chien_dich_id, (daChi.get(r.chien_dich_id) ?? 0) + Number(r.chi_phi)); const k = cdTheoId.get(r.chien_dich_id)?.kenh || "Chưa ghi kênh"; const c = theoKenh.get(k) ?? { chi: 0, click: 0, lead: 0 }; c.chi += Number(r.chi_phi); c.click += Number(r.click); theoKenh.set(k, c); }
    for (const l of d.lead) { const k = (l.chien_dich_id && cdTheoId.get(l.chien_dich_id)?.kenh) || (l.chien_dich_id ? "Chưa ghi kênh" : "Không gắn chiến dịch"); const c = theoKenh.get(k) ?? { chi: 0, click: 0, lead: 0 }; c.lead++; theoKenh.set(k, c); }
    const tongChi = [...daChi.values()].reduce((s, x) => s + x, 0);
    return {
      tomTat: [{ nhan: "Chi phí quảng cáo", so: `${tongChi.toLocaleString("vi-VN")} đ` }, { nhan: "Lead", so: String(d.lead.length) }, { nhan: "Sản phẩm nghiệm thu", so: d.coBang ? String(dongHieuLuc(d.so.filter((x) => x.thang === d.thang)).length) : NA }],
      bang: [
        { ten: "KPI và chất lượng", cot: [{ nhan: "Nhân sự", khoa: "nguoi", rong: 24 }, { nhan: "Sản lượng", khoa: "sl", so: true }, { nhan: "Mục tiêu", khoa: "mt" }, { nhan: "% đạt", khoa: "pt" }, { nhan: "Đúng hạn", khoa: "dh" }, { nhan: "Chất lượng", khoa: "cl" }], trong: d.coBang ? "Chưa giao KPI / chưa có nghiệm thu tháng này." : chuaBat,
          dong: nguoi.map((n) => { const ct = d.kpi.find((k) => k.nguoi_id === n) ?? CHI_TIEU_TRONG, t = thucTeThang(d.so, n, d.thang, ct); return { nguoi: d.ten.get(n) ?? "", sl: t.sanLuong, mt: ct.san_luong == null ? "Chưa giao" : String(ct.san_luong), pt: chuPhanTram(phanTramDat(t.sanLuong, ct.san_luong)), dh: t.dungHan == null ? NA : `${t.dungHan}%`, cl: t.chatLuong == null ? NA : String(t.chatLuong) }; }) },
        { ten: "Ngân sách chiến dịch", cot: [{ nhan: "Chiến dịch", khoa: "cd", rong: 36 }, { nhan: "Ngân sách", khoa: "ns" }, { nhan: "Đã chi trong kỳ", khoa: "chi", tien: true }], trong: "Không có chi phí trong kỳ.",
          dong: [...daChi.entries()].filter(([, v]) => v > 0).map(([id, chi]) => { const c = cdTheoId.get(id); return { cd: c ? d.tenCd.get(id) ?? c.ten : id, ns: c && c.ngan_sach > 0 ? `${c.ngan_sach.toLocaleString("vi-VN")} đ` : "Chưa đặt", chi }; }) },
        { ten: "Hiệu quả theo kênh", cot: [{ nhan: "Kênh", khoa: "kenh" }, { nhan: "Chi phí", khoa: "chi", tien: true }, { nhan: "Click", khoa: "click", so: true }, { nhan: "Lead", khoa: "lead", so: true }, { nhan: "Chi phí / lead", khoa: "cpl" }], trong: "Không có số liệu quảng cáo / lead trong kỳ.",
          dong: [...theoKenh.entries()].map(([kenh, c]) => ({ kenh, chi: c.chi, click: c.click, lead: c.lead, cpl: c.lead && c.chi ? `${Math.round(c.chi / c.lead).toLocaleString("vi-VN")} đ` : NA })) },
      ],
    };
  }
  if (tab === "chien_dich") {
    const daChi = new Map<string, number>(), lead = new Map<string, number>();
    for (const r of d.chiPhi) daChi.set(r.chien_dich_id, (daChi.get(r.chien_dich_id) ?? 0) + Number(r.chi_phi));
    for (const l of d.lead) if (l.chien_dich_id) lead.set(l.chien_dich_id, (lead.get(l.chien_dich_id) ?? 0) + 1);
    const cds = d.chienDich.filter((c) => c.trang_thai === "dang_chay" || daChi.has(c.id) || lead.has(c.id) || d.viec.some((v) => v.chien_dich_id === c.id));
    return {
      tomTat: [{ nhan: "Chiến dịch có hoạt động", so: String(cds.length) }],
      bang: [{ ten: "Chiến dịch", cot: [{ nhan: "Chiến dịch", khoa: "cd", rong: 36 }, { nhan: "Tiến độ", khoa: "td" }, { nhan: "KPI mục tiêu", khoa: "kpi" }, { nhan: "Lead trong kỳ", khoa: "lead", so: true }, { nhan: "Chi phí trong kỳ", khoa: "chi", tien: true }, { nhan: "Ngân sách", khoa: "ns" }], trong: "Không có chiến dịch hoạt động trong kỳ.",
        dong: cds.map((c) => {
          const td = d.coBang ? tienDoChienDich(d.hangMuc.filter((h) => h.chien_dich_id === c.id), d.viec.filter((v) => v.chien_dich_id === c.id)) : null;
          return { cd: d.tenCd.get(c.id) ?? c.ten, td: td == null ? NA : `${td}%`, kpi: c.kpi_mo_ta ? `${c.kpi_mo_ta}${c.kpi_muc_tieu != null ? `: ${c.kpi_muc_tieu} ${c.kpi_don_vi ?? ""}` : ""}` : NA, lead: lead.get(c.id) ?? 0, chi: daChi.get(c.id) ?? 0, ns: c.ngan_sach > 0 ? `${c.ngan_sach.toLocaleString("vi-VN")} đ` : "Chưa đặt" };
        }) }],
    };
  }
  // outsource
  const cot: CotBc[] = [{ nhan: "Hợp đồng", khoa: "hd", rong: 30 }, { nhan: "Đối tác", khoa: "dt", rong: 24 }, { nhan: "Hạng mục", khoa: "hm" }, { nhan: "Cam kết", khoa: "ck", so: true }, { nhan: "Bàn giao", khoa: "bg", so: true }, { nhan: "Nghiệm thu", khoa: "nt", so: true }, { nhan: "Còn thiếu", khoa: "thieu", so: true },
    ...(d.xemTien ? [{ nhan: "Giá trị HĐ", khoa: "gt" }, { nhan: "Đã trả", khoa: "tra" }, { nhan: "Công nợ", khoa: "no" }] : [])];
  const dong: Record<string, string | number | null>[] = [];
  for (const h of d.os.hopDong) {
    const no = congNo(h.gia_tri, d.os.thanhToan.filter((t) => t.hop_dong_id === h.id));
    const hms = d.os.hangMuc.filter((x) => x.hop_dong_id === h.id);
    for (const [i, x] of (hms.length ? hms : [null]).entries()) {
      const t = x ? tongHangMuc(Number(x.so_luong_cam_ket), d.os.banGiao.filter((b) => b.hang_muc_id === x.id)) : null;
      dong.push({ hd: `${h.ma} · ${h.ten}`, dt: h.doi_tac, hm: x ? `${x.loai} (${x.don_vi})` : "Chưa có hạng mục", ck: x ? Number(x.so_luong_cam_ket) : 0, bg: t?.daGiao ?? 0, nt: t?.daNghiemThu ?? 0, thieu: t?.conThieu ?? 0,
        ...(d.xemTien ? { gt: i === 0 && h.gia_tri != null ? `${h.gia_tri.toLocaleString("vi-VN")} đ` : "", tra: i === 0 ? `${no.daTra.toLocaleString("vi-VN")} đ` : "", no: i === 0 && no.conNo != null ? `${no.conNo.toLocaleString("vi-VN")} đ` : "" } : {}) });
    }
  }
  const choNt = d.os.banGiao.filter((b) => b.ket_qua === "cho").length;
  return {
    tomTat: d.os.coBang ? [{ nhan: "Hợp đồng", so: String(d.os.hopDong.length) }, { nhan: `Bàn giao ${KQ_BAN_GIAO.cho.toLowerCase()}`, so: String(choNt) }] : [],
    bang: [{ ten: "Outsource", cot, dong, trong: d.os.coBang ? "Chưa có hợp đồng outsource." : chuaBat }],
  };
}
/** Tuần kế tiếp của ngày `den` (để lấy kế hoạch tuần sau). */
export const tuanSau = (den: string) => khoangKy("tuan", cong(khoangKy("tuan", den).den, 1));
