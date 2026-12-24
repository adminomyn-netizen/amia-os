import { TriangleAlert } from "lucide-react";
import { ngayGioVN } from "@/lib/dinh-dang";
import { PHUT_NGUNG, thoiGianDep, tinhTrangDongBo } from "@/lib/dong-bo-pancake";
import { docNhipDongBo } from "@/lib/dong-bo-pancake-may-chu";

/** 2.5: dải cảnh báo khi đồng bộ Pancake (chạy trên máy Mac) ngừng quá 30 phút. Không ngừng thì không hiện gì.
 *  Chưa có mốc nào (bản đồng bộ cũ chưa ghi mốc) thì chỉ ghi chú nhỏ lúc tin cuối về, không báo đỏ để khỏi báo nhầm lúc vắng khách. */
export async function CanhBaoDongBo({ ghiChuKhiChuaCo = false }: { ghiChuKhiChuaCo?: boolean }) {
  const { ds, tinCuoi } = await docNhipDongBo().catch(() => ({ ds: [], tinCuoi: null }));
  const tt = tinhTrangDongBo(ds, Date.now());
  if (!tt.length) {
    return ghiChuKhiChuaCo ? <p className="mb-3 text-[12.5px] text-muc-3">Chưa có mốc đồng bộ Pancake trong phần mềm.{tinCuoi ? ` Tin Messenger mới nhất về lúc ${ngayGioVN(tinCuoi)}.` : ""}</p> : null;
  }
  const ngung = tt.filter((x) => x.ngung);
  if (!ngung.length) return null;
  return (
    <div role="alert" className="mb-4 flex items-start gap-2.5 rounded-the border border-canh-bao/40 bg-canh-bao-nen px-4 py-3 text-[13.5px] text-muc">
      <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-canh-bao" aria-hidden />
      <div>
        <b className="font-semibold">Đồng bộ Pancake đã ngừng quá {PHUT_NGUNG} phút.</b>{" "}
        {ngung.map((x) => `${x.nhan}: ${x.phutTuLanOk == null ? "chưa chạy được lần nào" : `lần chạy được cuối ${ngayGioVN(x.lanOk!)} (${thoiGianDep(x.phutTuLanOk)} trước)`}${x.loi ? ` · lỗi gần nhất: ${x.loi}` : ""}`).join(" · ")}.
        <div className="mt-0.5 text-muc-3">Lead và tin nhắn mới từ fanpage tạm chưa về phần mềm. Báo Kỹ thuật kiểm máy Mac chạy đồng bộ (bật máy, có mạng). Trong lúc chờ, trực page vẫn xem khách trên Pancake.</div>
      </div>
    </div>
  );
}
