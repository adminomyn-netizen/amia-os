import Link from "next/link";
import { redirect } from "next/navigation";
import { FileText } from "lucide-react";
import { yeuCauNoiBo } from "@/lib/auth";
import { sb } from "@/lib/db";
import { chonChiNhanhCl, layJdChiNhanh } from "@/lib/checklist";
import { nguoiGiaoMoi } from "@/lib/kpi-giao";
import { NHAN_VAI_JD, VAI_JD, duocSuaJd, duocXemQuanLyJd } from "@/lib/jd-checklist-tinh";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { The } from "@/components/hoa-hong/cs/KhoiCs";
import { NutHop, type Truong } from "@/components/ui/BieuMau";
import { KhoiJd, NHAN_TRANG_THAI_JD } from "@/components/checklist/KhoiJd";
import { luuJd } from "../actions";

/** Quản lý mô tả công việc của chi nhánh: xem mọi vai; sửa nếu là Chủ/Kỹ thuật hoặc Giám đốc chi nhánh trong chi nhánh mình. Kèm danh mục chỉ số gọi data đã rà từ Drive. Quyền kiểm ở máy chủ (người ngoài bị đưa về Nơi làm việc). */
export default async function TrangQuanLyJd({ searchParams }: { searchParams: Promise<{ cn?: string }> }) {
  const [nd, sp] = await Promise.all([yeuCauNoiBo(), searchParams]);
  const [{ cn, ds: dsCn }, v] = await Promise.all([chonChiNhanhCl(nd, sp.cn), nguoiGiaoMoi(nd)]);
  if (!cn || !duocXemQuanLyJd(v, cn)) redirect("/noi-lam-viec");
  const sua = duocSuaJd(v, cn);
  const [jd, { data: cs }] = await Promise.all([layJdChiNhanh(cn), sb().from("chi_so_goi").select("ma, ten, dinh_nghia, ap_dung, chi_tieu_mac_dinh, nguon, chi_so_phan_mem, thu_tu").order("thu_tu")]);
  jd.sort((a, b) => VAI_JD.indexOf(a.ma as (typeof VAI_JD)[number]) - VAI_JD.indexOf(b.ma as (typeof VAI_JD)[number]));
  const truong: Truong[] = [
    { ten: "chuc_danh", nhan: "Chức danh", loai: "chu", batBuoc: true },
    { ten: "trang_thai", nhan: "Trạng thái", loai: "chon", batBuoc: true, luaChon: Object.entries(NHAN_TRANG_THAI_JD).map(([gia_tri, nhan]) => ({ gia_tri, nhan })) },
    { ten: "bao_cao_cho", nhan: "Báo cáo cho", loai: "chu", rong: true },
    { ten: "muc_dich", nhan: "Mục đích công việc", loai: "nhieu_dong", rong: true },
    { ten: "nhiem_vu", nhan: "Nhiệm vụ chính (mỗi dòng một ý)", loai: "nhieu_dong", rong: true },
    { ten: "quyen_han", nhan: "Quyền hạn (mỗi dòng một ý)", loai: "nhieu_dong", rong: true },
    { ten: "kpi", nhan: "KPI (mỗi dòng một ý)", loai: "nhieu_dong", rong: true },
    { ten: "hoat_dong", nhan: "Đang dùng (tắt thì nhân viên không thấy)", loai: "gat" },
  ];
  return (
    <div>
      <TieuDeNoi tieuDe="Quản lý mô tả công việc" icon={FileText} quayLai={{ href: "/noi-lam-viec/mo-ta-cong-viec", nhan: "Mô tả công việc của tôi" }}
        phu={`${dsCn.find((c) => c.id === cn)?.ten ?? "Chi nhánh"}: ${jd.length} bản. ${sua ? "Bạn sửa được." : "Bạn chỉ xem (Chủ, Kỹ thuật hoặc Giám đốc chi nhánh mới sửa được)."} Bản seed lấy từ Sơ đồ & JD 2027 (dự thảo), KPI T11/2026 trên Drive.`} />
      <div className="mb-4 flex flex-wrap items-center gap-3 text-[13px]">
        <Link href={`/noi-lam-viec/checklist/mau${nd.chiNhanhId ? "" : `?cn=${cn}`}`} className="font-medium text-nhan-dam underline-offset-2 hover:underline">Checklist mẫu theo vai</Link>
        <Link href="/noi-lam-viec/checklist" className="font-medium text-nhan-dam underline-offset-2 hover:underline">Checklist hôm nay, % từng người</Link>
        {!nd.chiNhanhId && dsCn.length > 1 && dsCn.map((c) => <Link key={c.id} href={`/noi-lam-viec/mo-ta-cong-viec/quan-ly?cn=${c.id}`} className={`rounded-nho border px-2.5 py-1 ${c.id === cn ? "border-nhan bg-nhan-nhat font-medium text-nhan-dam" : "border-vien text-muc-2 hover:bg-giay-tram"}`}>{c.ten}</Link>)}
      </div>
      {jd.length === 0 && <p className="mb-4 text-[14px] text-muc-3">Chi nhánh này chưa có mô tả công việc nào.</p>}
      {jd.map((j) => (
        <div key={j.id} className="mb-3">
          <details className="rounded-hop border border-vien bg-giay-sang">
            <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 px-4 py-3 text-[14.5px] font-semibold text-muc">
              <span>{j.chucDanh}<span className="ml-2 text-[12px] font-normal text-muc-3">{NHAN_VAI_JD[j.ma as keyof typeof NHAN_VAI_JD] ?? j.ma}{j.hoatDong ? "" : " · đang tắt"}</span></span>
              <span className="text-[12px] font-normal text-muc-3">{NHAN_TRANG_THAI_JD[j.trangThai] ?? j.trangThai}</span>
            </summary>
            <div className="border-t border-vien p-2 sm:p-3">
              {sua && (
                <div className="mb-2 flex justify-end">
                  <NutHop nhan="Sửa" kieu="phu" tieuDe={`Sửa mô tả công việc: ${j.chucDanh}`} moTa="Lưu là áp dụng ngay cho nhân viên đúng vai. Mỗi dòng của ô nhiều dòng là một ý." truong={truong} action={luuJd}
                    giaTri={{ id: j.id, chuc_danh: j.chucDanh, trang_thai: j.trangThai, bao_cao_cho: j.baoCaoCho ?? "", muc_dich: j.mucDich ?? "", nhiem_vu: j.nhiemVu.join("\n"), quyen_han: j.quyenHan.join("\n"), kpi: j.kpi.join("\n"), hoat_dong: j.hoatDong }} rong />
                </div>
              )}
              <KhoiJd jd={j} />
            </div>
          </details>
        </div>
      ))}

      <The icon={FileText} mau="cam" tieuDe={`Chỉ tiêu gọi data (${(cs ?? []).length} chỉ số / quy tắc rà từ Drive)`}
        moTa="Chỉ tiêu mặc định chỉ ghi khi tài liệu có SỐ RÕ (Tư vấn 50 khách + 7 lịch mỗi ngày, Trị liệu 30 + 3, theo Checklist 2023, tài liệu cũ). Telesales và các tỉ lệ để trống chờ chị Lâm chốt. Cột “Nối phần mềm” là chỉ số đã chạy trong KPI từng nhân viên (Cần đạt = số MỖI NGÀY, nhập ở /bao-cao/kpi) và checklist ngày.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-[13px]">
            <thead><tr className="nhan-muc border-b border-vien text-left"><th className="py-2 pr-2 font-medium">Mã</th><th className="py-2 pr-2 font-medium">Chỉ số</th><th className="py-2 pr-2 font-medium">Áp dụng</th><th className="py-2 pr-2 font-medium">Chỉ tiêu theo tài liệu</th><th className="py-2 font-medium">Nối phần mềm</th></tr></thead>
            <tbody className="divide-y divide-vien align-top">
              {(cs ?? []).map((x) => (
                <tr key={x.ma}>
                  <td className="py-2 pr-2 font-medium tabular-nums">{x.ma}</td>
                  <td className="py-2 pr-2"><div className="font-medium text-muc">{x.ten}</div><div className="text-[12px] text-muc-3">{x.dinh_nghia}</div></td>
                  <td className="py-2 pr-2 text-muc-2">{x.ap_dung}</td>
                  <td className="py-2 pr-2 text-muc-2">{x.chi_tieu_mac_dinh}<div className="mt-0.5 text-[11.5px] text-muc-3">Nguồn: {x.nguon}</div></td>
                  <td className="py-2 text-muc-2">{x.chi_so_phan_mem ? `Có (${x.chi_so_phan_mem})` : "Chưa đo tự động"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </The>
    </div>
  );
}
