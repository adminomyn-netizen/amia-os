import Link from "next/link";
import { ngayGioVN } from "@/lib/dinh-dang";
import { NHAN_NGUON_DTG, type MucDtg } from "@/lib/dong-thoi-gian";

const MAU: Record<MucDtg["nguon"], string> = { lead: "bg-nhan", cham_soc: "bg-canh-bao", tu_van: "bg-vien-dam" };

/** 2.2: một dòng thời gian (liên hệ lead · gọi chăm sóc · tư vấn), mới nhất trên cùng. */
export function DongThoiGianChung({ ds, ten, trong = "Chưa có liên hệ nào." }: { ds: MucDtg[]; ten: Map<string, string>; trong?: string }) {
  if (!ds.length) return <p className="text-[14px] text-muc-3">{trong}</p>;
  return (
    <ol className="relative space-y-3 border-l border-vien pl-4">
      {ds.map((x) => (
        <li key={x.khoa} className="relative">
          <span aria-hidden className={`absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-tag ${MAU[x.nguon]}`} />
          <div className="text-[12.5px] text-muc-3">{ngayGioVN(x.luc)} · {NHAN_NGUON_DTG[x.nguon]}{x.nguoiId ? ` · ${ten.get(x.nguoiId) ?? ""}` : ""}</div>
          <div className="text-[14px] text-muc">{x.href ? <Link href={x.href} className="hover:underline">{x.tieuDe}</Link> : x.tieuDe}</div>
          {x.chiTiet && <div className="whitespace-pre-line text-[13.5px] text-muc-2 [overflow-wrap:anywhere]">{x.chiTiet}</div>}
        </li>
      ))}
    </ol>
  );
}
