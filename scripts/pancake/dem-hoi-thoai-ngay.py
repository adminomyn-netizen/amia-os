#!/usr/bin/env python3
"""(Bản trong repo, 26/12/2026: thay ~/.config/ags/tula-tools/pancake-dem-ngay.py khi Sếp gật.)
SỬA 26/12: ngày của hội thoại KHÔNG lấy thẳng inserted_at của Pancake nữa — Pancake đặt lại inserted_at khi đăng nhập lại trang
(sáng 26/12: hội thoại cũ hiện là "mới hôm nay"). Ngày = sớm nhất trong: tin đầu tiên đã lưu ở Hộp thư AMIA OS (hop_thu_tin, chỉ INBOX),
inserted_at, updated_at của Pancake (hội thoại không thể cập nhật trước khi có).
Đếm hội thoại MỚI mỗi ngày từ Pancake (trang Amia Vinh) rồi ghi vào app AMIA OS (chi_phi_qc_ngay, chiến dịch giả `pancake-hoi-thoai`).
Chỉ ĐỌC Pancake (không nhắn khách, không gắn thẻ). Đọc API công khai Pancake bằng page_access_token (từ 25/12; trước đó dùng tab Chrome ABA).
  python3 pancake-dem-ngay.py [số_ngày=3] [--thu]     --thu: chỉ in số đếm, không ghi vào app
Mỗi ngày (giờ VN, theo inserted_at của hội thoại): tin_nhan_moi = số hội thoại INBOX mới; lead_so = số hội thoại có SĐT.
Hội thoại COMMENT (bình luận) không tính là tin nhắn.
"""
import datetime, json, os, subprocess, sys, time, urllib.parse, urllib.request

ENV = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".env.local")  # .env.local của repo đang chạy
PAGE = "125397971450402"  # Trung tâm làm đẹp Amia (Vinh)
MA = "pancake-hoi-thoai"
VN = datetime.timedelta(hours=7)
# Phân loại thẻ Pancake (theo tên) cho bảng mkt_chat_ngay; thẻ lạ thì bỏ qua.
NHOM_THE = {}
for _loai, _ten in {
    "the_dich_vu": ["Triệt lông", "MFU", "Ultherapy PRIME", "Thermage FLX", "Nám", "Trị thâm", "Peel", "Tắm trắng", "CSD", "Mao mạch", "CO2", "Meso k kim", "Dịch vụ khác", "EMFACE", "EXION"],
    "giai_doan": ["Không quan tâm", "Quan tâm 1", "Quan tâm 2", "Tiềm năng", "Khách đặt lịch", "Khách xa", "Khách cũ", "Complain", "Đặt lịch lại", "Spam", "Có SĐT", "Khách quay lại", "Follow-up 3"],
    "nguon": ["Livestream", "Seeding", "AVI - Vinh", "ADL -  Đà Lạt", "Promo", "Comment"],
    "nhan_vien": ["Vân Tele", "Nguyên"],
}.items():
    for _t in _ten:
        NHOM_THE[_t] = _loai


def env(k):
    for l in open(ENV):
        if l.startswith(k + "="):
            return l.split("=", 1)[1].strip().strip('"')
    raise SystemExit("thiếu " + k)


def main():
    import fcntl
    khoa = open("/tmp/pancake-dem-ngay.lock", "w")
    try:
        fcntl.flock(khoa, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError:
        raise SystemExit("đang có lần chạy khác, bỏ qua (tránh hai lần cùng đọc một tab làm nhân đôi số)")
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    thu = "--thu" in sys.argv
    so_ngay = int(args[0]) if args else 3
    homnay = (datetime.datetime.utcnow() + VN).date()
    tu = homnay - datetime.timedelta(days=so_ngay - 1)
    gioi_han = (datetime.datetime.combine(tu, datetime.time()) - VN).isoformat()  # 00:00 VN của ngày bắt đầu, dạng UTC

    # 25/12: bỏ tab Chrome ABA (tab hay mất → dừng ghi từ 20/11), đọc API công khai Pancake bằng page_access_token (Keychain amia-pancake-page-token), chỉ đọc.
    tok = subprocess.run(["security", "find-generic-password", "-s", "amia-pancake-page-token", "-w"], capture_output=True, text=True).stdout.strip()
    if not tok:
        raise SystemExit("THIẾU KHOÁ TRANG PANCAKE trong Keychain")
    api = "https://pages.fm/api/public_api/v1/pages/%s" % PAGE

    def goi(duong):
        url = api + duong + ("&" if "?" in duong else "?") + "page_access_token=" + urllib.parse.quote(tok)
        for lan in range(4):
            try:
                return json.loads(urllib.request.urlopen(url, timeout=40).read())
            except Exception:
                if lan == 3:
                    raise
                time.sleep(3 * (lan + 1))

    since = int((datetime.datetime.combine(tu, datetime.time()) - VN).replace(tzinfo=datetime.timezone.utc).timestamp())
    until = int(time.time())
    rows, ids = [], set()
    # API lọc theo updated_at và trả rỗng nếu khoảng quá dài: cắt từng đoạn 7 ngày tới hiện tại; mỗi hội thoại rơi vào đúng đoạn chứa updated_at.
    for a in range(since, until, 7 * 86400):
        b = min(a + 7 * 86400, until)
        for trang in range(1, 400):
            cs = goi("/conversations?since=%d&until=%d&page_number=%d" % (a, b, trang)).get("conversations") or []
            if not cs:
                break
            for c in cs:
                if c["id"] not in ids:
                    ids.add(c["id"])
                    rows.append([c["id"], c.get("inserted_at") or "", c.get("updated_at"), c.get("type"), 1 if c.get("has_phone") else 0, [(t.get("id") if isinstance(t, dict) else t) for t in (c.get("tags") or [])]])
            time.sleep(0.2)
        else:
            raise SystemExit("QUÁ 400 TRANG, KHÔNG ghi để khỏi ghi số thiếu")
    ten_the = {int(t["id"]): t["text"] for t in (goi("/tags").get("tags") or [])}
    rows = [r[:5] + [[int(x) for x in r[5] if str(x).isdigit()]] for r in rows]
    rows = [r for r in rows if r[1] or r[2]]

    u, k = env("NEXT_PUBLIC_SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY")
    H = {"apikey": k, "Authorization": "Bearer " + k, "Content-Type": "application/json"}

    def rest(m, p, body=None, extra=None):
        h = dict(H)
        h.update(extra or {})
        r = urllib.request.urlopen(urllib.request.Request(u + "/rest/v1/" + p, data=json.dumps(body).encode() if body is not None else None, headers=h, method=m))
        t = r.read()
        return json.loads(t) if t else None

    def utc(s):
        s = str(s or "")[:19]
        return datetime.datetime.fromisoformat(s) if s else None

    # Tin đầu tiên đã lưu ở Hộp thư (đồng bộ dong-bo-hop-thu.mjs, 15 giây/lượt) cho các hội thoại INBOX.
    dau = {}
    inbox = [r[0] for r in rows if r[3] == "INBOX"]
    for i in range(0, len(inbox), 40):
        q = "hop_thu_hoi_thoai?kenh=eq.messenger&select=id,ma_ngoai&ma_ngoai=in.(%s)" % ",".join('"%s"' % x for x in inbox[i:i + 40])
        ht = {h["id"]: h["ma_ngoai"] for h in (rest("GET", urllib.parse.quote(q, safe="?=&.,()\"")) or [])}
        if not ht:
            continue
        for tr in range(0, 100):
            q2 = "hop_thu_tin?select=hoi_thoai_id,tao_luc&order=tao_luc.asc&hoi_thoai_id=in.(%s)&offset=%d&limit=1000" % (",".join(ht), tr * 1000)
            ts = rest("GET", q2) or []
            for t in ts:
                m = ht[t["hoi_thoai_id"]]
                v = utc(t["tao_luc"])  # PostgREST trả giờ UTC (+00:00): 19 ký tự đầu là giờ UTC
                if m not in dau or v < dau[m]:
                    dau[m] = v
            if len(ts) < 1000:
                break
    lech = 0
    rows2 = []
    for cid, ins, upd, loai, sdt, the in rows:
        cand = [x for x in (utc(ins), utc(upd), dau.get(cid)) if x]
        ngay0 = min(cand)
        if utc(ins) and ngay0 < utc(ins) and (utc(ins) - ngay0).total_seconds() > 3600:
            lech += 1
        rows2.append([ngay0, loai, sdt, the])
    print("hội thoại có inserted_at Pancake muộn hơn ngày thật quá 1 giờ (đã sửa):", lech)

    dem = {}
    chat = {}  # (ngày, loại, khoá) -> [hội thoại, có SĐT]; chỉ INBOX, thẻ lấy theo trạng thái hiện tại của hội thoại
    for ngay0, loai, sdt, the in rows2:
        d = (ngay0 + VN).date()
        if d < tu or d > homnay:
            continue
        x = dem.setdefault(d.isoformat(), {"inbox": 0, "comment": 0, "sdt": 0})
        if loai == "INBOX":
            x["inbox"] += 1
            x["sdt"] += sdt
            for tid in the:
                nhom = NHOM_THE.get(ten_the.get(tid, ""))
                if nhom:
                    c2 = chat.setdefault((d.isoformat(), nhom, ten_the[tid]), [0, 0])
                    c2[0] += 1
                    c2[1] += sdt
        elif loai == "COMMENT":
            x["comment"] += 1
    for d in [(tu + datetime.timedelta(days=i)).isoformat() for i in range((homnay - tu).days + 1)]:
        dem.setdefault(d, {"inbox": 0, "comment": 0, "sdt": 0})
    print("đọc", len(rows), "hội thoại; từ", tu, "đến", homnay)
    for d in sorted(dem):
        print(d, dem[d])
    if thu:
        tong = {}
        for (d, l, kh), v in chat.items():
            tong[(l, kh)] = tong.get((l, kh), 0) + v[0]
        print("theo thẻ (INBOX, cả kỳ):", {f"{l}/{kh}": n for (l, kh), n in sorted(tong.items())})
        return

    c = rest("GET", "chien_dich?ma=eq.%s&select=id" % MA)
    if not c:
        c = rest("POST", "chien_dich", [{
            "ma": MA, "ten": "Pancake · Hội thoại mới (số đo thực tế)", "muc_tieu": "thong_diep", "kenh": "Pancake", "trang_thai": "dang_chay",
            "ghi_chu": "Hàng ngày đếm từ Pancake trang Amia Vinh: Tin nhắn = hội thoại inbox mới; Lead = số hội thoại inbox mới có SĐT. Chi phí luôn 0 (chi phí nằm ở các chiến dịch meta-…).",
        }], extra={"Prefer": "return=representation"})
    cid = c[0]["id"]
    dong = [{"ngay": d, "chien_dich_id": cid, "chi_phi": 0, "tin_nhan_moi": v["inbox"], "lead_so": v["sdt"]} for d, v in sorted(dem.items())]
    rest("POST", "chi_phi_qc_ngay?on_conflict=ngay,chien_dich_id", dong, extra={"Prefer": "resolution=merge-duplicates,return=minimal"})
    print("đã ghi", len(dong), "ngày vào app")
    ct = [{"ngay": d, "loai": l, "khoa": kh, "hoi_thoai": v[0], "co_sdt": v[1]} for (d, l, kh), v in sorted(chat.items())]
    for i in range(0, len(ct), 500):
        rest("POST", "mkt_chat_ngay?on_conflict=ngay,loai,khoa", ct[i:i + 500], extra={"Prefer": "resolution=merge-duplicates,return=minimal"})
    print("đã ghi", len(ct), "dòng mkt_chat_ngay")


main()
