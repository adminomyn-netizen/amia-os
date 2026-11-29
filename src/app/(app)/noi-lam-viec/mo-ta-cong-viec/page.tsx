import Link from "next/link";
import { FileText } from "lucide-react";
import { yeuCauNoiBo } from "@/lib/auth";
import { layJdCuaVai, layNguoiCl } from "@/lib/checklist";
import { sb } from "@/lib/db";
import { nguoiGiaoMoi } from "@/lib/kpi-giao";
import { NHAN_VAI_JD, duocXemQuanLyJd, vaiJdCuaNv, vaiJdHienChoNv } from "@/lib/jd-checklist-tinh";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { KhoiJd } from "@/components/checklist/KhoiJd";

/** "Mô tả công việc của tôi": mỗi nhân viên chỉ thấy JD đúng vai của CHÍNH MÌNH (suy từ hồ sơ trên máy chủ). Người có quyền xem quản lý thì có đường sang trang quản lý. */
export default async function TrangMoTaCongViecCuaToi() {
  const nd = await yeuCauNoiBo();
  const db = sb();
  const [{ data: hs }, v] = await Promise.all([db.from("nhan_vien").select("nhom_hh, vai_tro, chuc_danh, chi_nhanh_id").eq("id", nd.nhanVienId).maybeSingle(), nguoiGiaoMoi(nd)]);
  const vai = hs ? vaiJdHienChoNv(vaiJdCuaNv({ nhomHh: hs.nhom_hh, vaiTro: hs.vai_tro, chucDanh: hs.chuc_danh })) : null;
  const cn = nd.chiNhanhId ?? hs?.chi_nhanh_id ?? null;
  const jd = vai && cn ? await layJdCuaVai(cn, vai) : null;
  const nguoi = await layNguoiCl(nd.nhanVienId);
  const quanLy = cn && duocXemQuanLyJd(v, cn);
  return (
    <div>
      <TieuDeNoi tieuDe="Mô tả công việc của tôi" icon={FileText} quayLai={{ href: "/noi-lam-viec", nhan: "Nơi làm việc" }} phu={vai ? `Chức danh của bạn trên phần mềm: ${hs?.chuc_danh ?? "—"} · Vai: ${NHAN_VAI_JD[vai]}` : "Mô tả công việc theo chức danh / vai của bạn."} />
      <div className="mb-4 flex flex-wrap items-center gap-3 text-[13px]">
        {nguoi && <Link href="/noi-lam-viec/checklist" className="font-medium text-nhan-dam underline-offset-2 hover:underline">Checklist công việc hôm nay</Link>}
        {quanLy && <Link href={`/noi-lam-viec/mo-ta-cong-viec/quan-ly${nd.chiNhanhId ? "" : `?cn=${cn}`}`} className="font-medium text-nhan-dam underline-offset-2 hover:underline">Quản lý mô tả công việc (mọi vai)</Link>}
      </div>
      {jd ? <KhoiJd jd={jd} /> : (
        <section className="rounded-hop border border-vien bg-giay-sang p-5">
          <h2 className="text-[16px] font-semibold text-muc">Chưa có mô tả công việc cho bạn</h2>
          <p className="mt-1 text-[13.5px] leading-relaxed text-muc-3">
            {!vai ? "Hồ sơ của bạn (nhóm, chức danh) chưa khớp vai nào đã có mô tả công việc trong phạm vi kinh doanh: Giám đốc chi nhánh, Tư vấn, Telesales, Thu ngân - Lễ tân, Nhân viên Trị liệu, Trưởng bộ phận Trị liệu, Bác sĩ."
              : "Chi nhánh của bạn chưa có mô tả công việc cho vai này hoặc bản này đang tắt."}
            {" "}Cần thêm thì nhờ Chủ hoặc Giám đốc chi nhánh kiểm tra chức danh và nhóm của bạn.
          </p>
        </section>
      )}
    </div>
  );
}
