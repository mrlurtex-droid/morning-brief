"""Собирает сайт: python3 build.py <страница-сводка index.html> <папка img>
Новости берутся из карточек сводки, поправки, видео и добавки из data/edits.json (действуют только на свою дату)."""
import html, json, os, re, shutil, sys
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
src, imgdir = sys.argv[1], sys.argv[2]
page = open(src, encoding="utf-8").read()
rd = lambda p: open(os.path.join(HERE, p), encoding="utf-8").read()
esc = lambda s: html.escape(s, quote=True)
NAMES = {"ru2ch": "Ньюсач", "dvachannel": "Двач", "alexandrshtefanov": "Штефанов", "KB_Announcments": "Карельский бальзам", "ru2chvg": "VG/Двач", "uniannet": "УНИАН"}

have = lambda n: os.path.isfile(os.path.join(imgdir, n))
def text(s): return html.unescape(re.sub(r"<[^>]+>", "", s)).replace("\xa0", " ").strip()
def nb(s):  # неразрывные пробелы после коротких слов и в числах
    s = re.sub(r"(?<![\w-])([А-Яа-яA-Za-z]{1,2}) (?=\S)", lambda m: m.group(1) + "\xa0", s)
    return re.sub(r"(\d) (?=(\d{3}\b|млн|млрд|трлн|тыс|км|%|₽))", lambda m: m.group(1) + "\xa0", s).replace(" —", "\xa0—")
def one(rx, s, d=""):
    m = re.search(rx, s, re.S); return m.group(1) if m else d

date_line = text(one(r'<p class="date">(.*?)</p>', page))
weekday, _, rest = date_line.partition(",")
day = rest.split("·")[0].strip(); city = rest.split("·")[1].strip() if "·" in rest else ""
E = json.loads(rd("data/edits.json"))
if E.get("date") != day: E = {}

# --- архив прошлых выпусков: archive/<ГГГГ-ММ-ДД>/ и archive/issues.json ---
import datetime
MON = {"января": 1, "февраля": 2, "марта": 3, "апреля": 4, "мая": 5, "июня": 6, "июля": 7, "августа": 8, "сентября": 9, "октября": 10, "ноября": 11, "декабря": 12}
def iso(dm):  # "28 декабря" -> "2026-12-28" (год: ближайший к сегодняшнему дню)
    d, m = dm.split()[:2]; t = datetime.date.today(); m = MON[m]
    y = t.year - 1 if m - t.month > 6 else t.year + 1 if t.month - m > 6 else t.year
    return "%04d-%02d-%02d" % (y, m, int(d))
ISSUE = iso(day)
AJ = os.path.join(HERE, "archive", "issues.json")
ARC = json.load(open(AJ, encoding="utf-8")) if os.path.isfile(AJ) else []
cur = os.path.join(HERE, "index.html")
if os.path.isfile(cur):
    old = open(cur, encoding="utf-8").read()
    oday = text(one(r"<title>Утренняя сводка — (.*?)</title>", old))
    oiso = iso(oday.split(",")[-1].strip()) if oday else ""
    if oiso and oiso != ISSUE and not any(a["d"] == oiso for a in ARC):
        AD = os.path.join(HERE, "archive", oiso); os.makedirs(AD, exist_ok=True)
        if os.path.isdir(os.path.join(HERE, "img")): shutil.copytree(os.path.join(HERE, "img"), os.path.join(AD, "img"), dirs_exist_ok=True)
        a = old.replace('href="site.css', 'href="../../site.css').replace('src="site.js', 'src="../../site.js').replace('href="fonts/', 'href="../../fonts/')
        a = re.sub(r'<script src="weather\.js[^"]*"></script>\n?', "", a)          # погода того дня, без живой подмены
        a = a.replace('<h1 class="logo"><a href="#top">', '<h1 class="logo"><a href="../../" title="Свежий выпуск">').replace('href="archive/', 'href="../')
        a = re.sub(r'(<body[^>]*>)', r'\1<a class="home" href="../../" title="Свежий выпуск">← На главную</a>', a, count=1)  # кнопка назад на главную
        open(os.path.join(AD, "index.html"), "w", encoding="utf-8").write(a)
        lead_ = one(r'(<article class="lead".*?</article>)', old)
        ARC.append(dict(d=oiso, title=oday, h=text(one(r"<h2>(.*?)</h2>", lead_)), img=one(r'src="img/([^"]+)"', lead_),
                        ids=sorted(set(re.findall(r'href="(https://(?!i\.ytimg)[^"#]+)"', old)))))
        ARC.sort(key=lambda a: a["d"], reverse=True)
        json.dump(ARC, open(AJ, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
SEEN = {u for a in ARC if a["d"] < ISSUE for u in a["ids"]}   # посты прошлых выпусков не повторяем

items, seen = [], {}
for a in re.findall(r'<article class="tg.*?</article>', page, re.S):
    pid = one(r't\.me/(\w+/\d+)"', a)
    if not pid: continue
    cls = one(r'class="([^"]*)"', a).split()
    key = pid + "v" if pid in seen else pid
    if key in seen: continue
    seen[key] = 1
    ps = [text(p) for p in re.findall(r"<p>(.*?)</p>", one(r'<div class="tg-b">(.*?)</div>', a), re.S)]
    f = [text(x) for x in re.findall(r"<span>(.*?)</span>", one(r'<div class="tg-f">(.*?)</div>', a))]
    items.append(dict(id=key, url="https://t.me/" + pid, h=re.sub(r'^[^\w«"]+', "", ps[0]), b=ps[1:], t=f[-1] if f else "",
        v=re.sub(r"[^\d.KMК]", "", f[0]) if len(f) > 1 else "", img=re.findall(r'src="img/([^"]+)"', a),
        r=[text(x) for x in re.findall(r"<span>(.*?)</span>", one(r'<div class="rx">(.*?)</div>', a))], top="top" in cls, vid="vid" in cls))
for x in E.get("add", []):
    if x["id"] not in seen: items.append(dict(url="https://t.me/" + re.sub(r"v$", "", x["id"]), img=x.get("img", []), r=x.get("r", []), top=False, vid=False, **{k: x[k] for k in ("id", "t", "v", "h", "b")}))
used_sets = set(); out = []
for it in items:
    i = it["id"]
    if i in E.get("drop", []): continue
    it["t"] = E.get("time", {}).get(i, it["t"]); it["img"] = E.get("photos", {}).get(i, it["img"])
    if i in E.get("head", {}): it["h"], it["b"] = E["head"][i][0], E["head"][i][1:]
    s = tuple(it["img"])
    if s and s in used_sets: continue      # один и тот же альбом в двух каналах
    used_sets.add(s)
    it["ch"] = it["url"].split("/")[3]; it["src"] = NAMES.get(it["ch"], it["ch"])
    it["video"] = E.get("video", {}).get(i, [])
    if it["vid"] and not it["video"] and it["img"] and have(it["img"][0]):   # размеры не сняты: берём их с кадра
        w0, h0 = Image.open(os.path.join(imgdir, it["img"][0])).size
        it["video"] = [{"p": it["url"][13:], "top": 44, "h": min(655, round(491 * h0 / w0)), "d": ""}]
    m = re.match(r"(?:(\d+) ([а-я]+),? )?(\d+):(\d+)", it["t"])
    d, mo, hh, mm = m.groups() if m else (None, None, "0", "0")
    order = {"ноя": 11, "дек": 12, "янв": 13, "фев": 14}
    it["key"] = ((order.get((mo or "")[:3], 0) * 100 + int(d)) if d else 9999, int(hh), int(mm))
    today = int(re.match(r"\d+", day).group())
    it["clock"] = "%d:%s" % (int(hh), mm)
    it["when"] = it["clock"] if not d else ("вчера, " + it["clock"] if int(d) == today - 1 else "%s %s" % (d, mo))
    out.append(it)
games = []
for x in E.get("vg", []):
    games.append(dict(x, url="https://t.me/" + x["id"], ch="ru2chvg", src="VG/Двач", video=x.get("video", []), when=x["t"], top=False, vid=False))
out = [x for x in out if x["url"] not in SEEN]
games = [x for x in games if x["url"] not in SEEN]
for g in E.get("poe", []): g["items"] = [x for x in g["items"] if x["u"] not in SEEN]
if E.get("poe"): E["poe"] = [g for g in E["poe"] if g["items"]]
if E.get("trash"):
    T_ = E["trash"]; tu_ = lambda i: "https://t.me/" + i
    T_["unian"] = [x for x in T_.get("unian", []) if tu_(x["id"]) not in SEEN]; T_["more"] = [x for x in T_.get("more", []) if tu_(x["id"]) not in SEEN]
    T_["truha"] = [x for x in T_.get("truha", []) if tu_(x[0]) not in SEEN]
    if not (T_["unian"] or T_["more"] or T_["truha"]): E["trash"] = {}
items = sorted(out, key=lambda x: x["key"], reverse=True)

O = os.path.join(HERE, "img"); shutil.rmtree(O, ignore_errors=True); os.makedirs(O); size = {}
def use(n):
    if n not in size:
        im = Image.open(os.path.join(imgdir, n)); size[n] = im.size
        shutil.copy(os.path.join(imgdir, n), O)
    return size[n]
ar = lambda n: use(n)[0] / use(n)[1]
for it in items + games: it["img"] = [n for n in it["img"] if have(n)]

def img(n, alt, eager=False):
    w, h = use(n)
    return '<img src="img/%s" width="%d" height="%d" alt="%s"%s>' % (n, w, h, esc(alt), "" if eager else ' loading="lazy"')
def figure(it, eager=False, lo=.8, hi=2.2):
    g = it["img"]; a = max(lo, min(hi, ar(g[0])))
    if len(g) == 1:
        a = ar(g[0]) if ar(g[0]) >= .5 else .5
        return '<button class="fig" style="--a:%.4f" data-z aria-label="Открыть фото">%s</button>' % (a, img(g[0], it["h"], eager))
    sl = "".join('<button class="sl" data-z aria-label="Открыть фото %d">%s</button>' % (k + 1, img(n, it["h"], eager and not k)) for k, n in enumerate(g))
    return '<div class="album" style="--a:%.4f"><div class="track">%s</div><button class="ar pv" aria-label="Назад">‹</button><button class="ar nx" aria-label="Дальше">›</button><span class="cnt">1 / %d</span></div>' % (a, sl, len(g))
def video(it):
    vs = it["video"]; out = []
    if "yt" in vs[0]:
        return '<div class="vid yt" role="button" tabindex="0" aria-label="Смотреть видео" data-yt="%s" style="--a:1.7778"><img src="https://i.ytimg.com/vi/%s/hqdefault.jpg" alt="%s" loading="lazy" style="object-fit:cover"></div>' % (vs[0]["yt"], vs[0]["yt"], esc(it["h"]))
    for k, v in enumerate(vs):
        n = "v_" + v["p"].replace("/", "_") + ".jpg"
        ps = img(n, it["h"]) if have(n) else img(it["img"][k], it["h"]) if k < len(it["img"]) else ""
        out.append('<div class="vid" data-p="%s" data-top="%d" data-h="%d" style="--a:%.4f"%s>%s</div>' % (v["p"], v["top"], v["h"], 491 / v["h"], " hidden" if k else "", ps))
    tabs = "" if len(vs) < 2 else '<div class="tabs">%s</div>' % "".join('<button%s>%s%d<small>%s</small></button>' % (' class="on"' if not k else "", "Видео " if len(vs) < 3 else "", k + 1, v["d"]) for k, v in enumerate(vs))
    return "".join(out) + tabs
def meta(it, src=True):
    r = "".join("<span>%s</span>" % esc(x) for x in it["r"][:2])
    return '<p class="meta">%s<time>%s</time>%s<a href="%s" target="_blank" rel="noopener">Обсудить</a></p>' % (
        '<b class="s-%s">%s</b>' % (it["ch"], it["src"]) if src else "", it["when"], '<span class="rx">%s</span>' % r if r else "", it["url"])
aid = lambda it: "n" + re.sub(r"\D", "", it["id"].split("/")[1]) + ("v" if it["id"].endswith("v") else "") + it["ch"][0]
def card(it, cls="", pic=True, body=True, tag="h3", src=True):
    m = video(it) if it["video"] else figure(it) if pic and it["img"] else ""
    return '<article class="c %s" id="%s">%s<%s>%s</%s>%s%s</article>' % (cls, aid(it), m, tag, nb(esc(it["h"])), tag,
        "".join("<p>%s</p>" % nb(esc(p)) for p in it["b"]) if body else "", meta(it, src))
def sec(i, title, inner, cls="", note=""):
    return '<section id="%s" class="%s"><div class="w"><header class="sh"><h2>%s</h2>%s</header>%s</div></section>' % (i, cls, title, "<span>%s</span>" % note if note else "", inner)

if not items: sys.exit("Нет ни одной новой новости: все уже были в прошлых выпусках (archive/issues.json). Нужны свежие посты.")
left = list(items)
def take(f, n=99):
    g = [x for x in left if f(x)][:n]
    for x in g: left.remove(x)
    return g
isyt = lambda x: bool(x["video"]) and "yt" in x["video"][0]
vids = take(lambda x: x["video"] and not isyt(x))
lead = (take(lambda x: x["top"], 1) or take(lambda x: x["img"] and x["ch"] != "alexandrshtefanov", 1) or take(lambda x: True, 1))[0]
kb = take(lambda x: x["ch"] == "KB_Announcments")
sht = take(lambda x: x["ch"] == "alexandrshtefanov")
# тема дня: самое частое имя собственное из заголовка главной новости
words = [w[:3] for w in re.findall(r"(?<=\s)[«]?([А-ЯЁ][а-яё]{3,})", lead["h"])]
cnt = {w: sum(w in x["h"] for x in left) for w in words}
stem = max(cnt, key=cnt.get) if cnt else ""
topic = take(lambda x: stem in x["h"]) if stem and cnt[stem] >= 4 else []
views = lambda x: float(re.sub(r"[^\d.]", "", x["v"]) or 0) * (1000 if re.search("[KК]", x["v"]) else 1)
side = [x for x in left if x["img"] and len(x["img"]) == 1 and ar(x["img"][0]) > 1.2 and ar(x["img"][0]) < 1.9]
side = sorted(side, key=views, reverse=True)[:2]
side += sorted([x for x in left if not x["img"]], key=views, reverse=True)[:3 - len(side)]
for x in side: left.remove(x)
pics = take(lambda x: x["img"])

newest = [x for x in items if x is not lead and x not in side][:8]
brief = "".join('<li><time>%s</time><a href="#%s">%s</a></li>' % (x["when"], aid(x), nb(esc(x["h"]))) for x in newest)
front = '<div class="w front"><div class="side">%s</div><article class="lead" id="%s"><h2>%s</h2>%s%s%s</article><aside class="brief"><h4>Последнее</h4><ol>%s</ol></aside></div>' % (
    "".join(card(x) for x in side), aid(lead), nb(esc(lead["h"])), (video(lead) if lead["video"] else figure(lead, True, 1.2, 1.8)) if lead["img"] else "",
    "".join("<p%s>%s</p>" % (' class="deck"' if not k else "", nb(esc(p))) for k, p in enumerate(lead["b"])), meta(lead), brief)

def shape(x): return 1.7778 if isyt(x) else 491 / x["video"][0]["h"] if x["video"] else max(.8, min(1.9, ar(x["img"][0])))
def rows(xs, src=True):  # ряды одинаковой высоты: каждое фото целиком
    A = [shape(x) for x in xs]; n = len(xs); best = [0] + [1e9] * n; cut = [0] * (n + 1)
    for j in range(1, n + 1):
        for i in range(max(0, j - 4), j):
            c = best[i] + (sum(A[i:j]) - 3.7) ** 2 + (9 if j - i == 1 else 0)
            if c < best[j]: best[j], cut[j] = c, i
    r = []; j = n
    while j: r.insert(0, (cut[j], j)); j = cut[j]
    return "".join('<div class="row">%s</div>' % "".join('<div style="--g:%.4f">%s</div>' % (A[k], card(xs[k], src=src)) for k in range(i, j)) for i, j in r)

def quotes():
    ec = one(r'(<section class="econ".*?</section>)', page)
    if not ec: return "", ""
    cells, blocks, fear = {}, [], ""
    for g in re.findall(r'<div class="eg">(.*?)(?=<div class="eg">|<p class="esrc"|</section>)', ec, re.S):
        rows_ = []
        for p, x in re.findall(r'<div class="q"[^>]*data-p="([^"]*)"[^>]*>(.*?)</div>', g, re.S):
            tk = text(one(r"<small>(.*?)</small>", x)); p = float(p or 0)
            r = dict(n=text(one(r"<b>(.*?)</b>", x)), k=tk, v=text(one(r'class="v">(.*?)</span>', x)), d=text(one(r'class="d">(.*?)</span>', x)), c="up" if p > 0 else "dn" if p < 0 else "", p=p)
            rows_.append(r); cells[tk] = r
        fg = one(r'(<div class="fg".*?</div>)', g)
        if fg: fear = one(r'data-v="(\d+)"', fg), text(one(r"<small>(.*?)</small>", fg))
        blocks.append((text(one(r"<h5>(.*?)</h5>", g)), rows_))
    roll = lambda r: '<span class="num" data-n>%s</span>' % r["v"]
    coin = [r for t, b in blocks for r in b if r["k"] in ("BTC", "ETH", "SOL")]
    crypto = "".join('<div class="coin" data-coin="%s"><div class="ct"><h4>%s<small>%s</small></h4><span class="chg %s">%s</span></div><p class="price">%s</p><div class="chart"></div><p class="hl"></p></div>' % (
        r["k"], r["n"], r["k"], r["c"], r["d"], roll(r)) for r in coin)
    tables = ""
    for t, b in blocks:
        b = [r for r in b if r not in coin]
        if not b: continue
        top = max([abs(r["p"]) for r in b] + [.01])
        tables += '<div class="qt"><h4>%s</h4><table>%s</table></div>' % (t, "".join(
            '<tr><th>%s<small>%s</small><i class="mv %s" style="--m:%.2f"></i></th><td>%s</td><td class="%s">%s</td></tr>' % (r["n"], r["k"], r["c"], abs(r["p"]) / top, roll(r), r["c"], r["d"] or "—") for r in b))
    if fear:
        tables += '<div class="qt fearbox" data-v="%s"><h4>Страх и жадность, крипта</h4><div class="gauge"><svg viewBox="0 0 200 112" aria-hidden="true"><defs><linearGradient id="gg"><stop stop-color="#d32f2f"/><stop offset=".5" stop-color="#e0b020"/><stop offset="1" stop-color="#1fa35c"/></linearGradient></defs><path d="M16 100a84 84 0 0 1 168 0" fill="none" stroke="url(#gg)" stroke-width="15" stroke-linecap="round"/><g class="needle"><path d="M97 100l3-70 3 70z"/><circle cx="100" cy="100" r="7"/></g></svg><p><b class="num" data-n>%s</b><span>%s</span></p></div><div class="fh"></div></div>' % (fear[0], fear[0], fear[1])
    strip = "".join('<a href="#money" data-s="%s"><b>%s</b> %s <i class="%s">%s</i></a>' % (k, r["n"], roll(r), r["c"], r["d"]) for k, r in sorted(cells.items(), key=lambda z: ["BTC", "ETH", "SOL", "USD", "EUR", "CNY", "SPX", "DJI", "IXIC", "RUT"].index(z[0]) if z[0] in ["BTC", "ETH", "SOL", "USD", "EUR", "CNY", "SPX", "DJI", "IXIC", "RUT"] else 99))
    body = '<div class="ranges" role="group" aria-label="Период графика"><button data-r="1">24 часа</button><button data-r="7" class="on">7 дней</button><button data-r="30">30 дней</button><span class="live" hidden><i></i>обновляется сейчас</span></div><div class="coins">%s</div><div class="cols3">%s</div><p class="src">%s Графики крипты: CoinGecko, индекс страха: alternative.me.</p>' % (crypto, tables, text(one(r'<p class="esrc">(.*?)</p>', ec)))
    return body, strip

S = []
q, strip = quotes()
if q: S.append(sec("money", "Экономика", q))
cols = lambda n: "grid4 n3" if n % 4 and (n % 3 == 0 or n == 3) else "grid4"
if topic:
    wide = [x for x in topic if x["img"] and ar(x["img"][0]) > .9][:1]; rest = [x for x in topic if x not in wide]
    S.append(sec("topic", "По теме: " + nb(esc(re.split("[:—]", lead["h"])[0].strip())), '<div class="tp%s">%s<div class="kbl">%s</div></div>' % (
        "" if wide else " all", "".join(card(x) for x in wide), "".join(card(x, pic=False) for x in rest))))
if not vids: S.append(sec("video", "Видео", nap(), "dark"))
if vids: S.append(sec("video", "Видео", '<div class="reel">%s</div>' % "".join('<div style="--g:%.4f">%s</div>' % (491 / x["video"][0]["h"], card(x)) for x in vids), "dark", "%d" % sum(len(x["video"]) for x in vids)))
S.append(sec("photo", "Фото дня", rows(pics) if pics else nap()))
NAPSVG = rd("static/nap-cat.svg") if os.path.isfile(os.path.join(HERE, "static/nap-cat.svg")) else ""
def nap(what="Публикаций сегодня нет"):  # канал без новых постов: спящий котик вместо пропуска
    return '<div class="nap">%s<p>%s</p></div>' % (NAPSVG, what)
def mix(big, sm, src=False):  # фото рядами; одно фото не стоит одно: текстовые карточки рядом с ним
    if len(big) == 1 and sm:
        return '<div class="solo"><div>%s</div><div class="kbl">%s</div></div>' % (card(big[0], src=src), "".join(card(x, src=src) for x in sm))
    return (rows(big, src) if big else "") + ('<div class="kbl">%s</div>' % "".join(card(x, src=src) for x in sm) if sm else "")
big = [x for x in kb if x["img"]]; sm = [x for x in kb if not x["img"]]
S.append(sec("kb", "Карельский бальзам", mix(big, sm) if kb else nap(), "", "канал в Telegram"))
if sht:
    p = [x for x in sht if x["img"] or isyt(x)]; t = [x for x in sht if x not in p]
    S.append(sec("column", "Колонка Александра Штефанова", (rows(p, False) if p else "") + ('<div class="%s thin">%s</div>' % (cols(len(t)), "".join(card(x, src=False) for x in t)) if t else ""), "tint", "историк, блогер"))
else: S.append(sec("column", "Колонка Александра Штефанова", nap(), "tint", "историк, блогер"))
if left:
    li = "".join('<li data-s="%s" id="%s"><time>%s</time><div><h3>%s</h3>%s%s</div></li>' % (x["ch"], aid(x), x["when"], nb(esc(x["h"])), "".join("<p>%s</p>" % nb(esc(p)) for p in x["b"]), meta(x)) for x in left)
    S.append(sec("feed", "Лента", '<ol class="feed">%s</ol>' % li))
if True:  # «Игры» всегда: пустой канал показывает котика
    def poe(g):
        pic = lambda x: '<a class="pw" href="%s" target="_blank" rel="noopener">%s</a>' % (x["u"], img(x["img"], x["h"])) if x["img"] and have(x["img"]) else ""
        return '<div class="pc"><h4>%s<small>%s</small></h4>%s</div>' % (g["name"], g["tag"], "".join('<article class="pn">%s<time>%s</time><h3><a href="%s" target="_blank" rel="noopener">%s</a></h3><p>%s</p></article>' % (pic(x), x["d"], x["u"], nb(esc(x["h"])), nb(esc(x["b"]))) for x in g["items"]))
    pm = [x for x in games if x["video"] or x["img"]]; pt = [x for x in games if x not in pm]
    poeh = '<div class="poe">%s</div>' % "".join(poe(g) for g in E["poe"]) if E.get("poe") else '<h3 class="sub">Path of Exile<small>новости игры</small></h3>' + nap("Новостей по Path of Exile сегодня нет")
    S.append(sec("games", "Игры", poeh + '<h3 class="sub">VG/Двач<small>канал в Telegram</small></h3>' + (mix(pm, pt) if games else nap()), "", "Path of Exile и всё остальное"))
if not E.get("trash"):
    S.append('<section id="trash"><div class="w"><header><h2>Треш-угол</h2><p>УНИАН и Труха как есть. Ничего не проверяли, верить необязательно.</p></header>%s</div></section>' % nap())
if E.get("trash"):
    T = E["trash"]; tu = lambda i: "https://t.me/" + i
    def un(x):
        v = '<div class="vid yt" role="button" tabindex="0" aria-label="Смотреть: %s" data-yt="%s" style="--a:1.7778"><img src="https://i.ytimg.com/vi/%s/hq720.jpg" alt="%s" loading="lazy" style="object-fit:cover"></div>' % (esc(x["yh"]), x["yt"], x["yt"], esc(x["yh"]))
        return '<div><article class="c">%s<h3><a href="%s" target="_blank" rel="noopener">%s</a></h3>%s<p class="meta"><time>%s</time><span class="rx">%s</span></p><p class="yv">Видео: %s</p></article></div>' % (v, tu(x["id"]), nb(esc(x["h"])), "<p>%s</p>" % nb(esc(x["b"])) if x["b"] else "", x["t"], x["r"], esc(x["yh"]))
    li = [[x["id"], x["t"], x["h"], "УНИАН"] for x in T.get("more", [])] + [x + ["Труха"] for x in T["truha"]]
    S.append('<section id="trash"><div class="w"><header><h2>Треш-угол</h2><p>УНИАН и Труха как есть. Ничего не проверяли, верить необязательно.</p></header><div class="reel">%s</div><ol class="tl">%s</ol></div></section>' % (
        "".join(un(x) for x in T["unian"]), "".join('<li><time>%s</time><a href="%s" target="_blank" rel="noopener">%s</a><small>%s</small></li>' % (t, tu(i), nb(esc(h)), s) for i, t, h, s in li)))
if ARC:  # прошлые выпуски, свежие сверху
    def iss(a):
        p = "archive/%s/" % a["d"]; im = "archive/%s/img/%s" % (a["d"], a["img"])
        pic = '<a class="pw" href="%s"><img src="%s" alt="%s" loading="lazy"></a>' % (p, im, esc(a["h"])) if a["img"] and os.path.isfile(os.path.join(HERE, im)) else ""
        return '<article class="c">%s<h3><a href="%s">%s</a></h3><p>%s</p></article>' % (pic, p, esc(a["title"]), nb(esc(a["h"])))
    S.append(sec("archive", "Прошлые выпуски", '<div class="kbl">%s</div>' % "".join(iss(a) for a in ARC if a["d"] < ISSUE), "", "%d" % len([a for a in ARC if a["d"] < ISSUE])))
W = [(text(one(r"^(.*?)<small>", t)), text(one(r"<small>(.*?)</small>", t)), text(p)) for t, p in re.findall(r'<div class="t">(.*?)</div>\s*<p>(.*?)</p>', page, re.S)]
FtoC = lambda t: (lambda m: str(round((int(m.group()) - 32) / 1.8)) if m else t)(re.search(r"-?\d+", t))  # погода в Цельсиях (Влад 30.12)
Fn = lambda t: (re.search(r"-?\d+", t) or [""])[0]
wx = '<a class="wx" href="#weather"><i class="wi"></i><em>%s</em> <b>%s°</b><span></span></a>' % (esc(city), FtoC(W[0][0])) if W else ""
if W:
    weather = rd("weather.html")
    for k, v in dict(CITY=esc(city), T=FtoC(W[0][0]), C=Fn(W[0][0]) + "°F", TXT=nb(esc(W[0][2])), T2=FtoC(W[1][0]) + "°" if len(W) > 1 else "", TXT2=nb(esc(W[1][2])) if len(W) > 1 else "").items():
        weather = weather.replace("{{%s}}" % k, v)
    S.insert(0, weather)
tick = "".join('<a href="#%s">%s</a>' % (aid(x), esc(x["h"])) for x in items[:9])
doc = rd("template.html")
for k, v in dict(DATE=esc(weekday + ", " + day), CITY=esc(city), WX=wx, TICK=tick, STRIP=strip, FRONT=front, BODY="".join(S),
                 DESC=esc(lead["h"]), VER=str(abs(hash(rd("site.css") + rd("site.js") + rd("weather.js"))) % 10**8)).items():
    doc = doc.replace("{{%s}}" % k, v)
open(os.path.join(HERE, "index.html"), "w", encoding="utf-8").write(doc)
print("ok: новостей %d, видео %d, фото %d; тема «%s» %d" % (len(items), len(vids), len(size), stem, len(topic)))
