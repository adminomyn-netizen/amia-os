// Người giới thiệu khi nguồn khách là "Khách cũ giới thiệu" (CRM Đợt 1, việc 1.5). Phần THUẦN, có test.
// Tìm theo tên chỉ trả tên + mã; số điện thoại chỉ trả khi người xem có quyền khach.sdt (che ở máy chủ, không tin trình duyệt).

export type UngVienGt = { id: string; ma: string; ho_ten: string; dien_thoai?: string | null };

/** Kết quả tìm theo tên: đúng một người thì nhận, không ai / nhiều người thì báo để nhập mã (nêu tối đa 5 người, chỉ tên + mã). */
export function chonNguoiGioiThieu(ds: UngVienGt[]): { id: string } | { loi: string } {
  if (ds.length === 1) return { id: ds[0].id };
  if (!ds.length) return { loi: "Không tìm thấy người giới thiệu theo mã, số điện thoại hoặc tên đó." };
  const ten = ds.slice(0, 5).map((k) => `${k.ho_ten} (${k.ma})`).join(", ");
  return { loi: `Có nhiều khách trùng tên: ${ten}${ds.length > 5 ? "…" : ""}. Nhập mã khách của người giới thiệu.` };
}

/** Gợi ý ô "Người giới thiệu": luôn có tên + mã; số điện thoại chỉ khi được xem. */
export const goiYGioiThieu = (ds: UngVienGt[], xemSdt: boolean) => ds.map((k) => ({ id: k.id, ma: k.ma, ho_ten: k.ho_ten, dien_thoai: xemSdt ? k.dien_thoai ?? "" : "" }));
