/** Các số trang cần hiện trên thanh phân trang: luôn có trang đầu, trang cuối và 2 trang mỗi bên trang đang xem; chỗ bị lược là `null`. */
export function dsSoTrang(trang: number, cuoi: number): (number | null)[] {
  const hien = new Set([1, cuoi]);
  for (let t = trang - 2; t <= trang + 2; t++) if (t >= 1 && t <= cuoi) hien.add(t);
  const ra: (number | null)[] = [];
  let truoc = 0;
  for (const t of [...hien].sort((a, b) => a - b)) {
    // Chỉ thiếu đúng một trang thì hiện luôn số đó thay cho dấu "…".
    if (t - truoc === 2) ra.push(t - 1);
    else if (t - truoc > 2) ra.push(null);
    ra.push(t);
    truoc = t;
  }
  return ra;
}
