import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { chayVoiKhach, chayVoiTu, taoDbVoiMigration } from "./khung";

// 0383: sửa hoá đơn đã chốt (mo_lai_hoa_don thu hồi thẻ, chốt lại cấp thẻ mới) thì lượt chờ / đang làm phải theo sang thẻ mới;
// không ghép được thì Kết thúc báo rõ. Đi đúng đường thật chot_hoa_don → mo_lai_hoa_don → chot_hoa_don.
const u = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const TN = u(1), NV = u(2);
let db: PGlite, CN: string, DV: string, DV2: string, THUONG: string, THEO_BUOI: string;
let dem = 0;
const q = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => (await db.query<T>(sql, p)).rows;

beforeAll(async () => {
  db = await taoDbVoiMigration();
  CN = (await q<{ id: string }>(`select id from chi_nhanh where ma='VINH'`))[0].id;
  for (const [id, ten, vai] of [[TN, "Thu Ngân", "thu_ngan"], [NV, "Chuyên Viên", "ktv"]])
    await q(`insert into nhan_vien (id, ho_ten, vai_tro, chi_nhanh_id) values ($1,$2,$3,$4)`, [id, ten, vai, CN]);
  const nhom = (await q<{ id: string }>(`select id from dich_vu_nhom where ten='Peel da'`))[0].id;
  DV = (await q<{ id: string }>(`insert into dich_vu (ma, nhom_id, ten, gia) values ('DVA',$1,'Dịch vụ A',500000) returning id`, [nhom]))[0].id;
  DV2 = (await q<{ id: string }>(`insert into dich_vu (ma, nhom_id, ten, gia) values ('DVB',$1,'Dịch vụ B',500000) returning id`, [nhom]))[0].id;
  THUONG = (await q<{ id: string }>(`insert into goi_the (ma, ten, loai, gia, so_buoi) values ('G1','Gói 1 buổi','lan',1000000,1) returning id`))[0].id;
  THEO_BUOI = (await q<{ id: string }>(`insert into goi_the (ma, ten, loai, gia, so_buoi, ban_theo_buoi) values ('GB','Gói bán theo buổi','lan',1000000,1,true) returning id`))[0].id;
});

const khachMoi = async () => {
  const n = ++dem;
  return (await q<{ id: string }>(`insert into khach_hang (ma, ho_ten, dien_thoai, chi_nhanh_id, nguon, nguoi_phu_trach_id) values ($1,$1,$2,$3,'mkt',$4) returning id`,
    [`KT${n}`, `09${String(n).padStart(8, "0")}`, CN, TN]))[0].id;
};

/** Một dòng bán gói: giá buổi = giá (gói 1 buổi); giá 0 = dòng tặng. */
type Dong = { gia: number; sl?: number; goi?: string };

async function themDong(hd: string, dong: Dong[]) {
  for (const d of dong) {
    const id = (await q<{ id: string }>(`insert into hoa_don_dong (hoa_don_id, loai, goi_id, ten, so_luong, don_gia) values ($1,'goi_the',$2,'Gói',$3,$4) returning id`,
      [hd, d.goi ?? THUONG, d.sl ?? 1, d.gia]))[0].id;
    await q(`insert into dong_nhan_vien (dong_id, nhan_vien_id, vai, ti_le) values ($1,$2,'ban',100)`, [id, TN]);
  }
}
const chot = (hd: string) => q(`select chot_hoa_don($1,$2)`, [hd, TN]);
const moLai = (hd: string) => q(`select mo_lai_hoa_don($1,'sửa đơn',$2)`, [hd, TN]);
async function taoDon(kh: string, dong: Dong[]) {
  const hd = (await q<{ id: string }>(`insert into hoa_don (ma, chi_nhanh_id, khach_id, nguoi_lap_id) values ('HD'||lpad(so_tiep_theo('hd')::text,6,'0'),$1,$2,$3) returning id`, [CN, kh, TN]))[0].id;
  await themDong(hd, dong);
  await chot(hd);
  return hd;
}
/** Mở lại đơn, thay toàn bộ dòng hàng. */
async function suaDong(hd: string, dong: Dong[]) {
  await moLai(hd);
  await q(`delete from dong_nhan_vien where dong_id in (select id from hoa_don_dong where hoa_don_id = $1)`, [hd]);
  await q(`delete from hoa_don_dong where hoa_don_id = $1`, [hd]);
  await themDong(hd, dong);
}

type The = { id: string; ma: string; gia: number };
/** Thẻ đang hiệu lực của đơn, theo thứ tự cấp. */
const theCua = async (hd: string): Promise<The[]> => (await q<{ id: string; ma: string; gia: string }>(
  `select t.id, t.ma, t.gia_tri_buoi::text gia from the_khach t join hoa_don_dong d on d.id = t.hoa_don_dong_id where d.hoa_don_id = $1 and t.trang_thai = 'hoat_dong' order by t.ma`, [hd]))
  .map((t) => ({ ...t, gia: Number(t.gia) }));
const theGia = async (hd: string, gia: number) => (await theCua(hd)).find((t) => t.gia === gia)!;

/** `phut` = mốc chuyen_luc tường minh (phút): now() trong PGlite chỉ tới mili giây, trùng mốc thì thứ tự ngẫu nhiên. */
const luot = async (the: string, phut: number, o: { dv?: string; tt?: "cho_lam" | "dang_lam" } = {}) => (await q<{ id: string }>(
  `insert into buoi_cho_lam (the_id, khach_id, chi_nhanh_id, dich_vu_id, nv_ids, trang_thai, chuyen_luc)
   select id, khach_id, chi_nhanh_id, $2, array[$3::uuid], $4, timestamptz '2026-01-01 08:00+07' + $5::int * interval '1 minute' from the_khach where id = $1 returning id`,
  [the, o.dv ?? DV, NV, o.tt ?? "dang_lam", phut]))[0].id;
const theCuaLuot = async (id: string) => (await q<{ the_id: string }>(`select the_id from buoi_cho_lam where id = $1`, [id]))[0].the_id;
const con = async (the: string) => Number((await q<{ s: string }>(`select coalesce(sum(so_buoi),0) s from the_so_cai where the_id = $1`, [the]))[0].s);
const xong = (id: string) => q(`select xong_buoi_cho($1, null, null, null, null, null, null, null, $2)`, [id, NV]);
const loiXong = async (id: string) => { try { await xong(id); } catch (e) { return (e as Error).message; } return ""; };
const ma = async (bang: "hoa_don" | "the_khach", id: string) => (await q<{ ma: string }>(`select ma from ${bang} where id = $1`, [id]))[0].ma;
const trangThai = async (hd: string) => (await q<{ t: string }>(`select trang_thai t from hoa_don where id = $1`, [hd]))[0].t;
const soDung = async (kh: string) => Number((await q<{ n: string }>(`select count(*) n from the_so_cai s join the_khach t on t.id = s.the_id where t.khach_id = $1 and s.loai = 'dung_buoi'`, [kh]))[0].n);
const cauChonLaiThe = async (the: string, hd: string, viec: "sửa" | "huỷ") =>
  `Thẻ ${await ma("the_khach", the)} của lượt này đã bị thu hồi do ${viec} hoá đơn ${await ma("hoa_don", hd)}. Nhờ thu ngân/quản lý chọn lại thẻ cho lượt (Thu ngân → Sửa dịch vụ / chuyên viên) rồi bấm Kết thúc lại.`;

describe("0383: lượt mở theo sang thẻ mới khi chốt lại đơn", () => {
  it("1. chốt lại cùng gói: lượt đang làm và chờ làm đều chuyển, Kết thúc trừ đúng 1 buổi, có ghi nhật ký", async () => {
    const hd = await taoDon(await khachMoi(), [{ gia: 1_000_000 }, { gia: 1_000_000 }]);
    const [a, b] = await theCua(hd);
    const dang = await luot(a.id, 1), cho = await luot(b.id, 2, { tt: "cho_lam" });
    await moLai(hd);
    await chot(hd);
    const moi = (await theCua(hd)).map((t) => t.id);
    const [mDang, mCho] = [await theCuaLuot(dang), await theCuaLuot(cho)];
    expect(moi).toContain(mDang);
    expect(moi).toContain(mCho);
    expect(mDang).not.toBe(mCho);
    expect(await con(mDang)).toBe(1);
    await xong(dang);
    expect(await con(mDang)).toBe(0);
    expect(await con(mCho)).toBe(1);
    const nk = await q<{ chi_tiet: { tu_the: string; sang_the: string; hoa_don_id: string } }>(`select chi_tiet from nhat_ky_truy_cap where hanh_dong = 'chuyen_luot_sang_the_moi' and doi_tuong_id = $1`, [dang]);
    expect(nk.map((x) => x.chi_tiet)).toEqual([{ hoa_don_id: hd, tu_the: a.id, sang_the: mDang }]);
  });

  it("2. sửa bỏ gói: chốt vẫn thành công, lượt giữ thẻ cũ, Kết thúc báo đúng câu có mã thẻ + mã hoá đơn, không trừ buổi", async () => {
    const kh = await khachMoi();
    const hd = await taoDon(kh, [{ gia: 1_000_000 }]);
    const [a] = await theCua(hd);
    const l = await luot(a.id, 1);
    await suaDong(hd, [{ gia: 1_000_000, goi: THEO_BUOI }]);
    await chot(hd);
    expect(await trangThai(hd)).toBe("hoan_thanh");
    expect(await theCuaLuot(l)).toBe(a.id);
    expect(await loiXong(l)).toBe(await cauChonLaiThe(a.id, hd, "sửa"));
    expect(await soDung(kh)).toBe(0);
  });

  it("3. đang sửa dở (chưa chốt lại): báo \"Hoá đơn đang sửa dở\"", async () => {
    const kh = await khachMoi();
    const hd = await taoDon(kh, [{ gia: 1_000_000 }]);
    const [a] = await theCua(hd);
    const l = await luot(a.id, 1);
    await moLai(hd);
    expect(await loiXong(l)).toBe(`Thẻ ${await ma("the_khach", a.id)} của lượt này đã bị thu hồi do sửa hoá đơn ${await ma("hoa_don", hd)}. Hoá đơn đang sửa dở: nhờ thu ngân chốt lại hoá đơn rồi bấm Kết thúc lại.`);
    expect(await soDung(kh)).toBe(0);
  });

  it("4. hai thẻ cùng gói cùng giá ghép 1-1; sửa còn một thẻ thì chỉ lượt chuyển sớm hơn được ghép", async () => {
    const hd = await taoDon(await khachMoi(), [{ gia: 1_000_000, sl: 2 }]);
    const [a, b] = await theCua(hd);
    const muon = await luot(a.id, 20), som = await luot(b.id, 10);
    await moLai(hd);
    await chot(hd);
    expect(new Set([await theCuaLuot(muon), await theCuaLuot(som)])).toEqual(new Set((await theCua(hd)).map((t) => t.id)));

    const cuMuon = await theCuaLuot(muon);
    await suaDong(hd, [{ gia: 1_000_000 }]);
    await chot(hd);
    const [duyNhat] = await theCua(hd);
    expect(await theCuaLuot(som)).toBe(duyNhat.id);
    expect(await theCuaLuot(muon)).toBe(cuMuon);
    expect(await loiXong(muon)).toBe(await cauChonLaiThe(cuMuon, hd, "sửa"));
    await xong(som);
    expect(await con(duyNhat.id)).toBe(0);
  });

  it("5. gói bán theo buổi: một thẻ hai lượt khác dịch vụ cùng sang một thẻ mới; giảm còn 1 buổi thì chỉ một lượt", async () => {
    const hd = await taoDon(await khachMoi(), [{ gia: 1_000_000, sl: 2, goi: THEO_BUOI }]);
    const [a] = await theCua(hd);
    const som = await luot(a.id, 1), muon = await luot(a.id, 2, { dv: DV2 });
    await moLai(hd);
    await chot(hd);
    const [moi] = await theCua(hd);
    expect([await theCuaLuot(som), await theCuaLuot(muon)]).toEqual([moi.id, moi.id]);

    await suaDong(hd, [{ gia: 1_000_000, sl: 1, goi: THEO_BUOI }]);
    await chot(hd);
    const [moi2] = await theCua(hd);
    expect([await theCuaLuot(som), await theCuaLuot(muon)]).toEqual([moi2.id, moi.id]);
  });

  it("6. đổi khách khi sửa đơn: không chuyển lượt sang thẻ của khách khác", async () => {
    const hd = await taoDon(await khachMoi(), [{ gia: 1_000_000 }]);
    const [a] = await theCua(hd);
    const l = await luot(a.id, 1);
    await moLai(hd);
    await q(`update hoa_don set khach_id = $2 where id = $1`, [hd, await khachMoi()]);
    await chot(hd);
    expect(await theCuaLuot(l)).toBe(a.id);
    expect(await loiXong(l)).toBe(await cauChonLaiThe(a.id, hd, "sửa"));
  });

  it("7. bỏ sửa (bo_sua_hoa_don): lượt cũng được chuyển sang thẻ cấp lại", async () => {
    const hd = await taoDon(await khachMoi(), [{ gia: 1_000_000 }]);
    const [a] = await theCua(hd);
    const l = await luot(a.id, 1);
    await moLai(hd);
    await q(`select bo_sua_hoa_don($1,$2)`, [hd, TN]);
    const [moi] = await theCua(hd);
    expect(moi.id).not.toBe(a.id);
    expect(await theCuaLuot(l)).toBe(moi.id);
    await xong(l);
    expect(await con(moi.id)).toBe(0);
  });

  it("8. mở lại hai lần liên tiếp: lượt theo tới thẻ mới nhất", async () => {
    const hd = await taoDon(await khachMoi(), [{ gia: 1_000_000 }]);
    const l = await luot((await theCua(hd))[0].id, 1);
    for (let i = 0; i < 2; i++) { await moLai(hd); await chot(hd); }
    const [moi] = await theCua(hd);
    expect(await theCuaLuot(l)).toBe(moi.id);
    await xong(l);
    expect(await con(moi.id)).toBe(0);
  });

  it("9. anon / authenticated không gọi được chuyen_luot_sang_the_moi; service_role chốt lại được và lượt vẫn chuyển", async () => {
    const goi = `select chuyen_luot_sang_the_moi('${u(99)}')`;
    await expect(chayVoiKhach(db, goi)).rejects.toThrow(/permission denied/);
    await expect(chayVoiTu(db, { sub: NV }, goi)).rejects.toThrow(/permission denied/);

    const hd = await taoDon(await khachMoi(), [{ gia: 1_000_000 }]);
    const [a] = await theCua(hd);
    const l = await luot(a.id, 1);
    await moLai(hd);
    await db.exec(`set role service_role`);
    try { await chot(hd); } finally { await db.exec(`reset role`); }
    expect(await theCuaLuot(l)).toBe((await theCua(hd))[0].id);
  });

  it.each([
    ["dòng tặng đứng trước", [{ gia: 0 }, { gia: 1_000_000 }]],
    ["dòng trả tiền đứng trước", [{ gia: 1_000_000 }, { gia: 0 }]],
  ])("10. hai thẻ cùng gói khác giá, %s lúc chốt lại: lượt sang thẻ cùng giá", async (_ten, dongMoi) => {
    for (const gia of [0, 1_000_000]) {
      const hd = await taoDon(await khachMoi(), [{ gia: 0 }, { gia: 1_000_000 }]);
      const l = await luot((await theGia(hd, gia)).id, 1);
      await suaDong(hd, dongMoi);
      await chot(hd);
      expect(await theCuaLuot(l)).toBe((await theGia(hd, gia)).id);
    }
  });

  it("11a. mở lại rồi huỷ: Kết thúc báo \"do huỷ hoá đơn\", không trừ buổi", async () => {
    const kh = await khachMoi();
    const hd = await taoDon(kh, [{ gia: 1_000_000 }]);
    const [a] = await theCua(hd);
    const l = await luot(a.id, 1);
    await moLai(hd);
    await q(`select huy_hoa_don($1,'khách đổi ý',$2)`, [hd, TN]);
    expect(await loiXong(l)).toBe(await cauChonLaiThe(a.id, hd, "huỷ"));
    expect(await soDung(kh)).toBe(0);
  });

  it("11b. huỷ thẳng đơn đã chốt: Kết thúc báo \"do huỷ hoá đơn\", không trừ buổi", async () => {
    const kh = await khachMoi();
    const hd = await taoDon(kh, [{ gia: 1_000_000 }]);
    const [a] = await theCua(hd);
    const l = await luot(a.id, 1);
    await q(`select huy_hoa_don($1,'khách đổi ý',$2)`, [hd, TN]);
    expect(await loiXong(l)).toBe(await cauChonLaiThe(a.id, hd, "huỷ"));
    expect(await soDung(kh)).toBe(0);
  });

  it.each([900_000, 2_500_000])("12. sửa giá dòng trả tiền thành %i: lượt trả tiền sang thẻ trả tiền, lượt tặng sang thẻ 0đ", async (giaMoi) => {
    const hd = await taoDon(await khachMoi(), [{ gia: 0 }, { gia: 1_000_000 }]);
    const traTien = await luot((await theGia(hd, 1_000_000)).id, 1), tang = await luot((await theGia(hd, 0)).id, 2);
    await suaDong(hd, [{ gia: 0 }, { gia: giaMoi }]);
    await chot(hd);
    expect(await theCuaLuot(traTien)).toBe((await theGia(hd, giaMoi)).id);
    expect(await theCuaLuot(tang)).toBe((await theGia(hd, 0)).id);
  });

  it("12b. hai dòng trả tiền, sửa 1.000.000 thành 700.000: lượt 800.000 vẫn sang thẻ 800.000, lượt kia sang thẻ 700.000", async () => {
    const hd = await taoDon(await khachMoi(), [{ gia: 1_000_000 }, { gia: 800_000 }]);
    const mot = await luot((await theGia(hd, 1_000_000)).id, 1), tam = await luot((await theGia(hd, 800_000)).id, 2);
    await suaDong(hd, [{ gia: 700_000 }, { gia: 800_000 }]);
    await chot(hd);
    expect(await theCuaLuot(tam)).toBe((await theGia(hd, 800_000)).id);
    expect(await theCuaLuot(mot)).toBe((await theGia(hd, 700_000)).id);
  });
});
