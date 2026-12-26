import { tienGon, tienVN } from "@/lib/dinh-dang";

const ddmm = (ngay: string) => `${ngay.slice(8)}/${ngay.slice(5, 7)}`;

/** Đường Thực thu theo ngày (SVG thuần, không thêm thư viện). Rê chuột lên chấm để xem số. */
export function DuongThucThu({ du }: { du: { ngay: string; tien: number }[] }) {
  const R = 640, C = 200, T = 12, D = 24, L = 44;
  const max = Math.max(1, ...du.map((d) => d.tien));
  const x = (i: number) => L + (i * (R - L - 8)) / Math.max(1, du.length - 1);
  const y = (v: number) => T + (C - T - D) * (1 - v / max);
  const duong = du.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(d.tien).toFixed(1)}`).join(" ");
  const vung = `${duong} L${x(du.length - 1).toFixed(1)},${C - D} L${L},${C - D} Z`;
  const moc = [0, 0.5, 1].map((k) => k * max);
  return (
    <svg viewBox={`0 0 ${R} ${C}`} className="h-auto w-full" role="img" aria-label="Thực thu theo ngày">
      {moc.map((m) => <g key={m}><line x1={L} x2={R - 8} y1={y(m)} y2={y(m)} stroke="var(--color-vien)" strokeDasharray="3 4" /><text x={L - 6} y={y(m) + 4} textAnchor="end" fontSize="11" fill="var(--color-muc-3)">{tienGon(m)}</text></g>)}
      <path d={vung} fill="var(--color-nhan-nhat)" opacity="0.7" />
      <path d={duong} fill="none" stroke="var(--color-nhan)" strokeWidth="2.2" strokeLinejoin="round" />
      {du.map((d, i) => (
        <g key={d.ngay}>
          <circle cx={x(i)} cy={y(d.tien)} r={i === du.length - 1 ? 4 : 2.6} fill="var(--color-nhan-dam)"><title>{`${ddmm(d.ngay)}: ${tienVN(d.tien)}`}</title></circle>
          {(i % 5 === 0 || i === du.length - 1) && <text x={x(i)} y={C - 6} textAnchor="middle" fontSize="11" fill="var(--color-muc-3)">{ddmm(d.ngay)}</text>}
        </g>
      ))}
    </svg>
  );
}

const SAC = ["var(--color-nhan)", "var(--color-sac-cam)", "var(--color-sac-xanh)", "var(--color-sac-tim)", "var(--color-sac-luc)", "var(--color-sac-hong)", "var(--color-muc-3)"];

/** Bánh tròn (vành khuyên) doanh số theo nhóm; quá 6 nhóm thì gộp phần còn lại vào "Nhóm khác". */
export function BanhTron({ du }: { du: { ten: string; tien: number }[] }) {
  const dau = du.slice(0, 6), con = du.slice(6).reduce((s, x) => s + x.tien, 0);
  const ds = con > 0 ? [...dau, { ten: "Nhóm khác", tien: con }] : dau;
  const tong = ds.reduce((s, x) => s + x.tien, 0);
  const r = 52, cv = 2 * Math.PI * r;
  const dai = ds.map((x) => (x.tien / tong) * cv);
  const batDau = dai.map((_, i) => dai.slice(0, i).reduce((s, v) => s + v, 0));
  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
      <svg viewBox="0 0 140 140" className="size-40 shrink-0" role="img" aria-label="Doanh số theo nhóm dịch vụ">
        <circle cx="70" cy="70" r={r} fill="none" stroke="var(--color-giay-tram)" strokeWidth="22" />
        {ds.map((x, i) => <circle key={x.ten} cx="70" cy="70" r={r} fill="none" stroke={SAC[i % SAC.length]} strokeWidth="22" strokeDasharray={`${dai[i]} ${cv - dai[i]}`} strokeDashoffset={-batDau[i]} transform="rotate(-90 70 70)"><title>{`${x.ten}: ${tienVN(x.tien)}`}</title></circle>)}
        <text x="70" y="66" textAnchor="middle" fontSize="10" fill="var(--color-muc-3)">Tổng</text>
        <text x="70" y="82" textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--color-muc)">{tienGon(tong)}</text>
      </svg>
      <ul className="w-full min-w-0 space-y-1.5 text-[13px]">
        {ds.map((x, i) => (
          <li key={x.ten} className="flex items-center gap-2">
            <span aria-hidden className="size-2.5 shrink-0 rounded-tag" style={{ background: SAC[i % SAC.length] }} />
            <span className="min-w-0 flex-1 truncate">{x.ten}</span>
            <span className="tabular-nums text-muc-3">{Math.round((x.tien / tong) * 100)}%</span>
            <span className="w-20 text-right tabular-nums">{tienGon(x.tien)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const THU = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

/** Lịch tháng nhỏ: mỗi ngày ghi số lịch hẹn; hôm nay tô đậm. */
export function LichThangNho({ dau, dem, homNay }: { dau: string; dem: Map<string, number>; homNay: string }) {
  const d0 = new Date(`${dau}T00:00:00Z`);
  const lech = (d0.getUTCDay() + 6) % 7;
  const soNgay = new Date(Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth() + 1, 0)).getUTCDate();
  const o = [...Array(lech).fill(null), ...Array.from({ length: soNgay }, (_, i) => i + 1)];
  return (
    <div>
      <p className="mb-2 text-[13px] font-medium text-muc-2">Tháng {d0.getUTCMonth() + 1}/{d0.getUTCFullYear()} · số lịch hẹn mỗi ngày</p>
      <div className="grid grid-cols-7 gap-1 text-center text-[12px]">
        {THU.map((t) => <div key={t} className="py-1 text-muc-3">{t}</div>)}
        {o.map((n, i) => {
          if (!n) return <div key={`r${i}`} />;
          const ngay = `${dau.slice(0, 8)}${String(n).padStart(2, "0")}`, so = dem.get(ngay) ?? 0, la = ngay === homNay;
          return (
            <a key={ngay} href={`/lich-hen?ngay=${ngay}`} className={`rounded-nho py-1 hover:bg-nhan-nhat ${la ? "bg-nhan text-white" : ""}`}>
              <div className="tabular-nums">{n}</div>
              <div className={`text-[10px] tabular-nums ${la ? "text-white/80" : so ? "text-nhan-dam" : "text-transparent"}`}>{so || "·"}</div>
            </a>
          );
        })}
      </div>
    </div>
  );
}
