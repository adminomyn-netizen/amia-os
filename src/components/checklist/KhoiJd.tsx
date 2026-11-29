import type { JdDong } from "@/lib/checklist";

export const NHAN_TRANG_THAI_JD: Record<string, string> = { du_thao_2027: "Dự thảo 2027, chờ duyệt (áp dụng từ 01/01/2027)", dang_ap_dung: "Đang áp dụng", chi_doi_chieu: "Bản cũ, chỉ để đối chiếu" };
const Muc = ({ tieuDe, ds, danSo }: { tieuDe: string; ds: string[]; danSo?: boolean }) => ds.length === 0 ? null : (
  <div className="mb-4">
    <h3 className="mb-1.5 text-[12.5px] font-semibold uppercase tracking-wide text-muc-2">{tieuDe}</h3>
    {danSo ? <ol className="list-decimal space-y-1 pl-5 text-[14px] leading-relaxed text-muc">{ds.map((x, i) => <li key={i}>{x}</li>)}</ol> : <ul className="list-disc space-y-1 pl-5 text-[14px] leading-relaxed text-muc">{ds.map((x, i) => <li key={i}>{x}</li>)}</ul>}
  </div>
);

/** Nội dung một JD (đọc). */
export function KhoiJd({ jd }: { jd: JdDong }) {
  return (
    <section className="rounded-hop border border-vien bg-giay-sang p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <h2 className="text-[18px] font-semibold leading-snug text-muc">{jd.chucDanh}</h2>
        <span className={`rounded-nho px-2 py-0.5 text-[12px] font-medium ${jd.trangThai === "dang_ap_dung" ? "bg-nhan-nhat text-nhan-dam" : "bg-canh-bao-nen text-canh-bao"}`}>{NHAN_TRANG_THAI_JD[jd.trangThai] ?? jd.trangThai}</span>
      </div>
      {jd.baoCaoCho && <p className="mb-3 text-[13.5px] text-muc-2">Báo cáo cho: <b>{jd.baoCaoCho}</b></p>}
      {jd.mucDich && <div className="mb-4"><h3 className="mb-1.5 text-[12.5px] font-semibold uppercase tracking-wide text-muc-2">Mục đích công việc</h3><p className="text-[14px] leading-relaxed text-muc">{jd.mucDich}</p></div>}
      <Muc tieuDe="Nhiệm vụ chính" ds={jd.nhiemVu} danSo />
      <Muc tieuDe="Quyền hạn" ds={jd.quyenHan} />
      <Muc tieuDe="KPI (T11/2026)" ds={jd.kpi} />
      <p className="mt-2 text-[12px] leading-relaxed text-muc-3">Nguồn: {jd.nguon ?? "—"}. Cập nhật lần cuối {new Date(jd.suaLuc).toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}.</p>
    </section>
  );
}
