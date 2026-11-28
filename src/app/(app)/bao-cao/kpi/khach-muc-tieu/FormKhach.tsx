"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChonKhach, type KhachChon } from "@/components/khach/ChonKhach";
import { OTien } from "@/components/ui/OTien";
import { NHAN_O, NUT_CHINH, NUT_CHU_NGUY, O_NHAP } from "@/components/ui/dinh-dang";
import type { timKhach } from "@/app/(app)/ban-hang/actions";
import { luuKhachMucTieu, timKhachMucTieu, xoaKhachMucTieu } from "./actions";

/** Nhân viên ghi khách tiềm năng của mình cho một ngày: tìm khách có sẵn (gắn khach_id để tự tính kết quả) hoặc gõ tay. */
export function FormKhach({ cn, ngay }: { cn: string; ngay: string }) {
  const router = useRouter();
  const [khach, setKhach] = useState<KhachChon | null>(null);
  const [ten, setTen] = useState(""), [sdt, setSdt] = useState(""), [goi, setGoi] = useState(""), [tien, setTien] = useState(0), [ghiChu, setGhiChu] = useState("");
  const [loi, setLoi] = useState("");
  const [dang, bat] = useTransition();
  const gui = () => {
    setLoi("");
    const fd = new FormData();
    fd.set("chi_nhanh_id", cn); fd.set("ngay", ngay);
    if (khach) fd.set("khach_id", khach.id);
    fd.set("ten_khach", khach ? khach.ho_ten : ten); fd.set("sdt", khach ? "" : sdt);
    fd.set("goi_ban", goi); fd.set("doanh_thu_muc_tieu", String(tien)); fd.set("ghi_chu", ghiChu);
    bat(async () => {
      try {
        const kq = await luuKhachMucTieu(fd);
        if (kq.loi) { setLoi(kq.loi); return; }
        setKhach(null); setTen(""); setSdt(""); setGoi(""); setTien(0); setGhiChu("");
        router.refresh();
      } catch { setLoi("Chưa lưu được vì máy chủ báo lỗi hoặc mạng yếu. Tải lại trang rồi bấm lại một lần."); }
    });
  };
  return (
    <div className="space-y-3">
      <div>
        <label className={NHAN_O}>Khách (tìm khách có sẵn để máy tự tính kết quả chốt, hoặc gõ tay bên dưới)</label>
        <ChonKhach khach={khach} onDoi={setKhach} tim={timKhachMucTieu as unknown as typeof timKhach} />
      </div>
      {!khach && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className={NHAN_O}>Họ tên khách (gõ tay)</label><input value={ten} onChange={(e) => setTen(e.target.value)} maxLength={120} className={O_NHAP} /></div>
          <div><label className={NHAN_O}>Số điện thoại</label><input value={sdt} onChange={(e) => setSdt(e.target.value)} inputMode="tel" maxLength={16} className={O_NHAP} /></div>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label className={NHAN_O}>Gói bán mục tiêu</label><input value={goi} onChange={(e) => setGoi(e.target.value)} maxLength={200} className={O_NHAP} /></div>
        <div><label className={NHAN_O}>Doanh thu mục tiêu</label><OTien giaTri={tien} onDoi={setTien} ariaLabel="Doanh thu mục tiêu" /></div>
      </div>
      <div><label className={NHAN_O}>Ghi chú</label><input value={ghiChu} onChange={(e) => setGhiChu(e.target.value)} maxLength={500} className={O_NHAP} /></div>
      {loi && <p role="alert" className="text-[13.5px] text-loi">{loi}</p>}
      <button type="button" className={NUT_CHINH} disabled={dang} onClick={gui}>{dang ? "Đang lưu" : "Thêm khách mục tiêu"}</button>
    </div>
  );
}

export function NutXoaKhach({ id }: { id: string }) {
  const router = useRouter();
  const [dang, bat] = useTransition();
  const [loi, setLoi] = useState("");
  return (
    <span>
      <button type="button" className={NUT_CHU_NGUY} disabled={dang} onClick={() => {
        if (!window.confirm("Xoá khách mục tiêu này?")) return;
        const fd = new FormData(); fd.set("id", id);
        bat(async () => { try { const kq = await xoaKhachMucTieu(fd); if (kq.loi) setLoi(kq.loi); else router.refresh(); } catch { setLoi("Chưa xoá được, thử lại."); } });
      }}>{dang ? "Đang xoá" : "Xoá"}</button>
      {loi && <span role="alert" className="block text-[12px] text-loi">{loi}</span>}
    </span>
  );
}
