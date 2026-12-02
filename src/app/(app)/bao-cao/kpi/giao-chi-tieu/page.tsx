import Link from "next/link";
import { AlertTriangle, ChevronLeft, ChevronRight, History, Network } from "lucide-react";
import { yeuCauNoiBo } from "@/lib/auth";
import { sb } from "@/lib/db";
import { homNayHCM } from "@/lib/dinh-dang";
import { chonThangKpi } from "@/lib/kpi-muc-tieu-tinh";
import { layCayGiao } from "@/lib/kpi-giao";
import { NHAN_CAP, GHI_CHU_PHONG_KHAC, duocVaoTrangGiao, duocXemNut, lamPhang, nhanTrangThai, duocSuaNut, type Nut } from "@/lib/kpi-giao-tinh";
import { hienNguoi } from "@/lib/kpi-xem-nguoi";
import { layBangXacNhan } from "@/lib/kpi-xac-nhan";
import { BangXacNhanChiTieu } from "@/components/kpi/BangXacNhanChiTieu";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { The } from "@/components/hoa-hong/cs/KhoiCs";
import { NhanMuc, dong, pct } from "@/components/kpi/KhoiChiTieu";
import { OGiaoNut, NutSaoChepGiao } from "./OGiao";

/** "Vượt" (tổng cấp con lớn hơn cấp cha) là chồng chéo có chủ ý theo email chỉ tiêu 11/2026 của P. HCNS (bác sĩ, giám đốc, tư vấn cùng một đơn): hiện ở mức thông tin, không đỏ. */
const KIEU = { chua: "cho", "da-giao": "tot", du: "tot", thieu: "cho", vuot: "tram" } as const;
const gio = (iso: string) => new Date(iso).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/** Giao chỉ tiêu theo cấp: cây Công ty → Chi nhánh → Phòng → Người của một tháng. Cấp trên giao cấp ngay dưới; mỗi người chỉ thấy và sửa phần mình được phân quyền (kiểm ở máy chủ). Chỉ báo trong phần mềm. */
export default async function TrangGiaoChiTieu({ searchParams }: { searchParams: Promise<{ thang?: string; sua?: string }> }) {
  const [nd, sp] = await Promise.all([yeuCauNoiBo(), searchParams]);
  const hom = homNayHCM(), { nam, thang, khoa } = chonThangKpi(sp.thang, hom);
  const { raw, v, goc, chuaGiaoCuaToi } = await layCayGiao(nd, nam, thang);
  const thangUrl = sp.thang ?? "";
  if (!duocVaoTrangGiao(v)) return <p className="text-[14px] text-muc-3">Bạn không có quyền xem cây chỉ tiêu. Số liệu của bạn nằm ở “Số liệu của tôi”.</p>;
  const tr = thang === 1 ? `${nam - 1}-12` : `${nam}-${String(thang - 1).padStart(2, "0")}`, sau = thang === 12 ? `${nam + 1}-01` : `${nam}-${String(thang + 1).padStart(2, "0")}`;
  const hang: { n: Nut; sau: number }[] = [];
  const di = (ds: Nut[], d: number) => { for (const n of ds) { hang.push({ n, sau: d }); di(n.con, d + 1); } };
  di(goc, 0);
  const phang = lamPhang(goc);
  const lech = phang.filter((n) => n.trangThai === "thieu" || n.trangThai === "vuot");
  const tenTruong = (pb: string | null) => { const p = raw.phong.find((x) => x.id === pb); return p?.truongId ? raw.nv.find((x) => x.id === p.truongId)?.ten ?? null : null; };
  const coTheGiao = phang.some((n) => n.sua);
  const sua = sp.sua === "1" && coTheGiao;
  const duocDatTruong = v.vaiTro === "chu" || v.vaiTro === "ky_thuat";
  const bangXn = (await layBangXacNhan(nam, thang)).filter((x) => hienNguoi(v, x.cnId, { id: x.nvId, pbId: x.pbId, pb: x.pb, coSo: true }));

  // Lịch sử đổi chỉ tiêu của tháng, chỉ những dòng người xem được phép thấy.
  const { data: ls } = await sb().from("muc_tieu_lich_su").select("luc, nguoi_id, cap, chi_nhanh_id, phong_ban_id, nhan_vien_id, cu, moi, ghi_chu").eq("nam", nam).eq("thang", thang).order("luc", { ascending: false }).limit(200);
  const thay = (ls ?? []).filter((x) => duocXemNut(v, x.cap as Nut["cap"], { cnId: x.chi_nhanh_id, pbId: x.phong_ban_id })).slice(0, 60);
  const ten = (id: string | null) => raw.nv.find((x) => x.id === id)?.ten ?? "—";
  const tenNutLs = (x: (typeof thay)[number]) => x.cap === "cong_ty" ? "Toàn công ty" : x.cap === "chi_nhanh" ? raw.chiNhanh.find((c) => c.id === x.chi_nhanh_id)?.ten ?? "Chi nhánh" : x.cap === "phong" ? raw.phong.find((p) => p.id === x.phong_ban_id)?.ten ?? "Phòng" : ten(x.nhan_vien_id);

  return (
    <div>
      <TieuDeNoi tieuDe="Chỉ tiêu theo cấp" icon={Network} quayLai={{ href: "/bao-cao/kpi", nhan: "KPI mục tiêu" }}
        phu={`Tháng ${thang}/${nam}. Chi nhánh → Phòng → Người, mỗi người một dòng. Muốn xem doanh số đến từ đâu thì mở Đo lường 5 ways.`}>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/bao-cao/kpi/5-ways" className="mr-1 rounded-nho border border-nhan px-3 py-1.5 text-[13.5px] font-semibold text-nhan-dam hover:bg-nhan-nhat">Đo lường 5 ways</Link>
          <Link href={`?thang=${tr}${sua ? "&sua=1" : ""}`} className="inline-flex h-9 w-9 items-center justify-center rounded-nho border border-vien hover:bg-giay-tram" aria-label="Tháng trước"><ChevronLeft className="h-4 w-4" aria-hidden /></Link>
          <span className="rounded-nho border border-nhan bg-nhan-nhat px-3 py-1.5 text-[14px] font-semibold text-nhan-dam">{String(thang).padStart(2, "0")}/{nam}</span>
          <Link href={`?thang=${sau}${sua ? "&sua=1" : ""}`} className="inline-flex h-9 w-9 items-center justify-center rounded-nho border border-vien hover:bg-giay-tram" aria-label="Tháng sau"><ChevronRight className="h-4 w-4" aria-hidden /></Link>
          {khoa !== hom.slice(0, 7) && <Link href="?" className="text-[13px] text-nhan-dam underline">Về tháng này</Link>}
        </div>
      </TieuDeNoi>

      {sua && (chuaGiaoCuaToi > 0 || lech.length > 0) && (
        <div className="mb-4">
          <The icon={AlertTriangle} mau="cam" tieuDe="Cần kiểm soát" moTa="Hệ thống không nhắn tin cho ai; việc nhắc người phụ trách do cấp trên.">
            <ul className="space-y-2 text-[13.5px]">
              {chuaGiaoCuaToi > 0 && <li className="flex items-start gap-2.5"><NhanTrangThai kieu="loi">Cần giao</NhanTrangThai><span className="text-muc-2">Tháng {thang}/{nam} còn <b>{chuaGiaoCuaToi}</b> nút chưa giao chỉ tiêu thuộc trách nhiệm của bạn (các nút “Chưa giao” có đánh dấu bên dưới).</span></li>}
              {lech.slice(0, 12).map((n) => <li key={n.khoa} className="flex items-start gap-2.5"><NhanTrangThai kieu={n.trangThai === "vuot" ? "tram" : "cho"}>{n.trangThai === "vuot" ? "Thông tin" : "Lệch"}</NhanTrangThai><span className="text-muc-2">{NHAN_CAP[n.cap]} {n.ten}: {nhanTrangThai(n).toLowerCase()} (tổng cấp con {dong(n.tongCon)} so với chỉ tiêu {dong(n.chiTieu ?? 0)}){n.trangThai === "vuot" ? ". Chồng chéo vì bác sĩ, giám đốc, tư vấn cùng một đơn (theo email chỉ tiêu của Phòng HCNS), không phải lỗi" : ""}.</span></li>)}
              {lech.length > 12 && <li className="text-muc-3">… và {lech.length - 12} nút lệch khác.</li>}
            </ul>
          </The>
        </div>
      )}

      <The icon={Network} mau="xanh" tieuDe={sua ? `Giao chỉ tiêu tháng ${thang}/${nam}` : `Chỉ tiêu tháng ${thang}/${nam}`}
        moTa={sua ? "Nhập chỉ tiêu ngay ở ô của từng dòng, để trống rồi lưu là xoá. Tổng của cấp dưới có thể lệch cấp trên, lệch bao nhiêu hiện rõ ở cột bên cạnh." : "Thực đạt tự chạy từ hoá đơn, chia cho người chốt như tính hoa hồng. Xanh: kịp tiến độ, vàng: dưới 90% tiến độ, đỏ: dưới 70%. Mấy ngày đầu tháng chưa báo động."}
        phai={coTheGiao ? <Link href={sua ? "?" + (thangUrl ? `thang=${thangUrl}` : "") : `?sua=1${thangUrl ? `&thang=${thangUrl}` : ""}`} className="rounded-nho border border-nhan px-3 py-1.5 text-[13.5px] font-semibold text-nhan-dam hover:bg-nhan-nhat">{sua ? "Xem kết quả" : "Giao chỉ tiêu"}</Link> : undefined}>
        {hang.length === 0 ? <p className="text-[14px] text-muc-3">Chưa có nút nào trong phạm vi bạn được xem.</p> : (
          <div className="overflow-x-auto">
            <table className={`w-full text-[13.5px] ${sua ? "min-w-[860px]" : "min-w-[640px]"}`}>
              <thead><tr className="nhan-muc border-b border-vien text-left">
                {sua ? (<>
                  <th className="py-2.5 pr-3 font-medium">Nút</th><th className="py-2.5 pr-3 text-right font-medium">Chỉ tiêu đã giao</th><th className="py-2.5 pr-3 text-right font-medium">Tổng cấp dưới</th><th className="py-2.5 pr-3 font-medium">Trạng thái</th><th className="py-2.5 font-medium">Sao chép tháng trước</th>
                </>) : (<>
                  <th className="py-2.5 pr-3 font-medium">Nút</th><th className="py-2.5 pr-3 text-right font-medium">Chỉ tiêu</th><th className="py-2.5 pr-3 text-right font-medium">Thực đạt</th><th className="py-2.5 pr-3 text-right font-medium">% đạt</th><th className="py-2.5 font-medium">Mức</th>
                </>)}
              </tr></thead>
              <tbody className="divide-y divide-vien">
                {hang.map(({ n, sau: d }) => {
                  const suaPhong = n.cap === "chi_nhanh" && duocSuaNut(v, "phong", { cnId: n.cnId });
                  const suaNguoi = n.cap === "phong" && n.pbId != null && duocSuaNut(v, "nhan_vien", { cnId: n.cnId, pbId: n.pbId });
                  const thieuGiao = n.canGiao && n.chiTieu == null && n.chiuTrachNhiem;
                  const laTruong = n.cap === "nhan_vien" && !!n.nvId && raw.phong.some((p) => p.id === n.pbId && p.truongId === n.nvId);
                  const chuaTruong = n.cap === "phong" && n.pbId != null && !tenTruong(n.pbId);
                  const to = n.cap === "chi_nhanh" || n.cap === "phong" || n.cap === "cong_ty";
                  return (
                    <tr key={n.khoa} id={`nut-${n.khoa.replace(/:/g, "-")}`} className={`align-top ${sua && thieuGiao ? "bg-canh-bao-nen/50" : ""} ${n.cap === "chi_nhanh" || n.cap === "cong_ty" ? "bg-giay-sang" : ""}`}>
                      <td className="py-2 pr-3" style={{ paddingLeft: `${d * 20 + 4}px` }}>
                        <span className={to ? "font-semibold text-muc" : "text-muc"}>{n.ten}</span>
                        {laTruong && <span className="ml-2 rounded-nho bg-nhan-nhat px-1.5 py-0.5 text-[11px] font-medium text-nhan-dam">Trưởng phòng</span>}
                        {sua && chuaTruong && <span className="block text-[11.5px] font-normal text-muc-3">Chưa chỉ định trưởng phòng{duocDatTruong && <> · <Link href="/nhan-su/danh-muc" className="text-nhan-dam underline">chỉ định</Link></>}</span>}
                      </td>
                      {sua ? (<>
                        <td className="py-2 pr-3 text-right tabular-nums">
                          {n.sua ? <OGiaoNut cap={n.cap} nam={nam} thang={thang} cn={n.cnId} pb={n.pbId} nv={n.nvId} gia={n.chiTieu} /> : n.chiTieu != null ? dong(n.chiTieu) : <span className="text-muc-3">Chưa giao</span>}
                          {n.choXacNhan && <span className="block text-[11.5px] font-normal text-canh-bao">chờ xác nhận</span>}
                        </td>
                        <td className="py-2 pr-3 text-right tabular-nums text-muc-2">{n.con.length ? <>{dong(n.tongCon)}{n.chenhCon != null && n.chenhCon !== 0 && <span className={`block text-[11.5px] ${n.trangThai === "vuot" ? "text-muc-3" : "text-canh-bao"}`}>{n.chenhCon > 0 ? "còn thiếu " : "vượt "}{dong(Math.abs(n.chenhCon))}</span>}</> : "—"}</td>
                        <td className="py-2 pr-3"><NhanTrangThai kieu={KIEU[n.trangThai]}>{nhanTrangThai(n)}</NhanTrangThai>{n.chuaGiaoCon > 0 && <span className="block text-[11.5px] text-canh-bao">{n.chuaGiaoCon} nút con chưa giao</span>}</td>
                        <td className="py-2">
                          <div className="flex flex-wrap gap-1.5">
                            {n.cap === "cong_ty" && n.sua && <NutSaoChepGiao cap="cong_ty" nam={nam} thang={thang} nhan="Công ty" />}
                            {n.cap === "cong_ty" && n.sua && <NutSaoChepGiao cap="chi_nhanh" nam={nam} thang={thang} nhan="Các chi nhánh" />}
                            {suaPhong && <NutSaoChepGiao cap="phong" nam={nam} thang={thang} cn={n.cnId} nhan="Các phòng" />}
                            {suaNguoi && <NutSaoChepGiao cap="nhan_vien" nam={nam} thang={thang} cn={n.cnId} pb={n.pbId} nhan="Người trong phòng" />}
                          </div>
                        </td>
                      </>) : (<>
                        <td className="py-2 pr-3 text-right tabular-nums">
                          {n.hieuLuc != null ? <span className={to ? "font-semibold" : ""}>{dong(n.hieuLuc)}</span> : <span className="text-muc-3">—</span>}
                          {n.chiTieu == null && n.hieuLuc != null && <span className="block text-[11.5px] font-normal text-muc-3">cộng từ cấp dưới</span>}
                        </td>
                        <td className="py-2 pr-3 text-right tabular-nums">{dong(n.thuc)}</td>
                        <td className="py-2 pr-3 text-right tabular-nums">{pct(n.pct, 1)}</td>
                        <td className="py-2"><NhanMuc mau={n.mau} /></td>
                      </>)}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {sua && <p className="mt-3 text-[12px] text-muc-3">Quyền giao: Chủ / Kỹ thuật giao chi nhánh; Giám đốc chi nhánh giao phòng và nhân viên của chi nhánh mình; trưởng phòng giao nhân viên trong phòng. Kế toán xem, không sửa. Doanh số tính theo người chốt đơn nên chỉ tiêu cá nhân có thể chồng nhau; tổng chi nhánh không cộng chồng. {GHI_CHU_PHONG_KHAC}</p>}
      </The>

      <div className="mt-4"><BangXacNhanChiTieu ds={bangXn} nam={nam} thang={thang} hom={hom} /></div>

      <div className="mt-4">
        <The icon={History} mau="xanh" tieuDe={`Lịch sử đổi chỉ tiêu tháng ${thang}/${nam}`} moTa="Ai, lúc nào, cũ → mới. Chỉ hiện những nút bạn được xem.">
          {thay.length === 0 ? <p className="text-[14px] text-muc-3">Chưa có thay đổi nào ghi lại trong tháng này.</p> : (
            <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-[13.5px]">
              <thead><tr className="nhan-muc border-b border-vien text-left"><th className="py-2 pr-3 font-medium">Lúc</th><th className="py-2 pr-3 font-medium">Người sửa</th><th className="py-2 pr-3 font-medium">Nút</th><th className="py-2 pr-3 text-right font-medium">Cũ</th><th className="py-2 text-right font-medium">Mới</th></tr></thead>
              <tbody className="divide-y divide-vien">{thay.map((x, i) => <tr key={i}><td className="py-1.5 pr-3 tabular-nums text-muc-2">{gio(x.luc)}</td><td className="py-1.5 pr-3 text-muc">{ten(x.nguoi_id)}</td><td className="py-1.5 pr-3 text-muc-2">{NHAN_CAP[x.cap as Nut["cap"]]}: {tenNutLs(x)}{x.ghi_chu && <span className="block text-[11.5px] text-muc-3">{x.ghi_chu}</span>}</td><td className="py-1.5 pr-3 text-right tabular-nums text-muc-3">{x.cu == null ? "chưa có" : dong(Number(x.cu))}</td><td className="py-1.5 text-right tabular-nums">{x.moi == null ? "xoá" : dong(Number(x.moi))}</td></tr>)}</tbody>
            </table></div>
          )}
        </The>
      </div>
    </div>
  );
}
