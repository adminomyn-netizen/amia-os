import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const sql = readFileSync(join(__dirname, "../supabase/migrations/0468_huy_hd_khi_buoi_da_hoan.sql"), "utf8");
const than = (ten: string) => {
  const i = sql.indexOf(`CREATE OR REPLACE FUNCTION public.${ten}(`);
  return sql.slice(i, sql.indexOf("end $function$;", i));
};

describe("huỷ/sửa hoá đơn khi buổi đã hoàn (0468)", () => {
  it("chỉ thay thân 2 hàm, không đụng bảng, không mở giao dịch riêng", () => {
    expect(sql).toMatch(/CREATE OR REPLACE FUNCTION public\.huy_hoa_don\(p_id uuid, p_ly_do text, p_nguoi uuid\)/);
    expect(sql).toMatch(/CREATE OR REPLACE FUNCTION public\.mo_lai_hoa_don\(p_id uuid, p_ly_do text, p_nguoi uuid\)/);
    expect(sql).not.toMatch(/\b(alter table|drop |delete from|truncate)\b/i);
    expect(sql).not.toMatch(/^\s*(begin|commit|rollback)\s*;|begin transaction|start transaction/im);
  });
  for (const [ten, viec] of [["huy_hoa_don", "huỷ"], ["mo_lai_hoa_don", "sửa"]] as const) {
    it(`${ten}: chặn theo buổi dùng thuần + buổi chưa huỷ, thẻ tiền giữ như cũ`, () => {
      const t = than(ten);
      expect(t).not.toMatch(/c\.loai in \('dung_buoi','tru_tien'\)/);
      expect(t).toMatch(/c\.loai in \('dung_buoi','hoan_buoi'\)\), 0\) < 0/);
      expect(t).toMatch(/b\.trang_thai <> 'huy'/);
      expect(t).toMatch(/for update of t/);
      expect(t).toContain("còn % buổi đã dùng — vào hồ sơ thẻ bấm Huỷ buổi trước, rồi huỷ/sửa hoá đơn.");
      expect(t).toMatch(/c\.loai = 'tru_tien'/);
      expect(t).toContain(`đã được dùng, không ${viec} được — điều chỉnh thẻ trước`);
      // thu hồi vẫn cộng mọi dòng sổ thẻ → buổi đã hoàn thì về đúng 0
      expect(t).toMatch(/'thu_hoi', -r\.sb, -r\.st/);
      // kiểm thẻ nằm sau kiểm khoá sổ
      expect(t.indexOf("đã khoá sổ")).toBeLessThan(t.indexOf("buổi đã dùng"));
    });
  }
});
