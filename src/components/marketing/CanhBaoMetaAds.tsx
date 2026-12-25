import { TriangleAlert } from "lucide-react";
import { sb } from "@/lib/db";
import { ngayGioVN } from "@/lib/dinh-dang";
import { thoiGianDep } from "@/lib/dong-bo-pancake";
import { tinhTrangMeta } from "@/lib/dong-bo-meta";

/** Dải cảnh báo khi kéo chi phí Meta Ads ngừng (mốc dong_bo_nhip 'meta-ads'). Chạy bình thường hoặc chưa có mốc thì không hiện gì. Lỗi đọc → không chặn trang. */
async function docTinhTrangMeta() {
  const { data } = await sb().from("dong_bo_nhip").select("ten, lan_chay, lan_ok, loi").eq("ten", "meta-ads").maybeSingle().then((r) => r, () => ({ data: null }));
  return tinhTrangMeta(data, Date.now());
}

export async function CanhBaoMetaAds() {
  const tt = await docTinhTrangMeta();
  if (!tt?.ngung) return null;
  return (
    <div role="alert" className="mb-4 flex items-start gap-2.5 rounded-the border border-canh-bao/40 bg-canh-bao-nen px-4 py-3 text-[13.5px] text-muc">
      <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-canh-bao" aria-hidden />
      <div>
        <b className="font-semibold">Chi phí Meta Ads đang không về phần mềm.</b>{" "}
        {tt.lanOk ? `Lần kéo được cuối ${ngayGioVN(tt.lanOk)} (${thoiGianDep((tt.gioTuLanOk ?? 0) * 60)} trước).` : "Chưa kéo được lần nào."}
        {tt.loi ? ` Lỗi gần nhất: ${tt.loi.slice(0, 160)}` : ""}
        <div className="mt-0.5 text-muc-3">{tt.goiY ?? "Báo Kỹ thuật kiểm việc kéo số Meta."} Trong lúc chờ, chi phí, CPL và giá mỗi lead từ ngày đó tới nay chưa đủ.</div>
      </div>
    </div>
  );
}
