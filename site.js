{
const $$ = (s, r = document) => [...r.querySelectorAll(s)], root = document.documentElement;
document.getElementById('theme').onclick = () => {
  const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches;
  root.dataset.theme = dark ? 'light' : 'dark';
  try { localStorage.setItem('theme', root.dataset.theme) } catch (e) {}
};
// раздел, который сейчас на экране
const links = $$('nav a'), spy = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) links.forEach(a => a.classList.toggle('on', a.hash === '#' + e.target.id));
}), { rootMargin: '-30% 0px -65%' });
$$('main section').forEach(s => spy.observe(s));
// мягкое появление
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
if (!calm) {
  const rv = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); rv.unobserve(e.target) } }), { rootMargin: '0px 0px -40px' });
  $$('section .c, .feed li, .cols3>div').forEach(c => { if (c.getBoundingClientRect().top > innerHeight) { c.classList.add('rv'); rv.observe(c) } });
}
// альбомы
$$('.album').forEach(a => {
  const t = a.querySelector('.track'), n = t.children.length, c = a.querySelector('.cnt');
  const at = () => Math.round(t.scrollLeft / t.clientWidth), go = d => t.scrollTo({ left: ((at() + d + n) % n) * t.clientWidth, behavior: calm ? 'auto' : 'smooth' });
  a.querySelector('.pv').onclick = () => go(-1); a.querySelector('.nx').onclick = () => go(1);
  t.addEventListener('scroll', () => { c.textContent = at() + 1 + ' / ' + n }, { passive: true });
});
// фото во весь экран
const box = document.getElementById('box'), big = box.querySelector('img'), cap = box.querySelector('p');
let set = [], cur = 0;
const show = k => { cur = (k + set.length) % set.length; big.src = set[cur].src; big.alt = set[cur].alt; $$('.ar', box).forEach(b => b.hidden = set.length < 2) };
document.addEventListener('click', e => {
  const z = e.target.closest('[data-z]'); if (!z) return;
  set = $$('img', z.closest('.album') || z); cap.textContent = set[0].alt; show(set.indexOf(z.querySelector('img'))); box.showModal();
});
box.querySelector('.pv').onclick = () => show(cur - 1); box.querySelector('.nx').onclick = () => show(cur + 1);
box.addEventListener('click', e => { if (e.target === box || e.target === big || e.target.closest('.x')) box.close() });
box.addEventListener('keydown', e => { if (set.length > 1 && e.key === 'ArrowRight') show(cur + 1); if (set.length > 1 && e.key === 'ArrowLeft') show(cur - 1) });
// видео: плеер Telegram, обрезанный ровно по ролику. Внутри страницы 500px ролик занимает 491px и начинается на 8px
const W = 491, X = 8;
const fit = v => {
  const cr = v.querySelector('.crop'); if (!cr) return;
  const h = +v.dataset.h, s = Math.min(v.clientWidth / W, v.clientHeight / h); if (!s) return;
  Object.assign(cr.style, { width: W * s + 'px', height: h * s + 'px', left: (v.clientWidth - W * s) / 2 + 'px', top: (v.clientHeight - h * s) / 2 + 'px' });
  cr.firstChild.style.transform = `scale(${s}) translate(${-X}px,${-v.dataset.top}px)`;
};
const load = v => {
  if (v.querySelector('.crop')) return;
  const cr = document.createElement('div'), f = document.createElement('iframe'); cr.className = 'crop';
  f.title = 'Видео'; f.allow = 'autoplay; fullscreen'; f.scrolling = 'no'; f.src = 'https://t.me/' + v.dataset.p + '?embed=1&single=1&userpic=0';
  f.onload = () => setTimeout(() => v.classList.add('ok'), 350);
  // прозрачный слой ловит перетаскивание; вокруг кнопки play в нём окно, чтобы видео запускалось с одного клика
  const g = document.createElement('div'); g.className = 'grab';
  g.onclick = () => { g.remove(); v.classList.add('hint'); setTimeout(() => v.classList.remove('hint'), 1200) };
  cr.append(f, g); v.append(cr); fit(v);
};
const vo = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { load(e.target); vo.unobserve(e.target) } }), { rootMargin: '500px' });
const ro = new ResizeObserver(es => es.forEach(e => fit(e.target)));
$$('.vid.yt').forEach(v => {
  const play = () => { if (v.classList.contains('ok')) return; const f = document.createElement('iframe');
    f.title = 'Видео YouTube'; f.allow = 'autoplay; fullscreen; picture-in-picture'; f.allowFullscreen = true; f.referrerPolicy = 'strict-origin-when-cross-origin';
    f.src = 'https://www.youtube-nocookie.com/embed/' + v.dataset.yt + '?autoplay=1&rel=0'; v.append(f); v.classList.add('ok') };
  v.onclick = play; v.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); play() } };
});
$$('.vid:not(.yt)').forEach(v => { vo.observe(v); ro.observe(v) });
$$('.tabs').forEach(t => { const vs = $$('.vid', t.parentNode); $$('button', t).forEach((b, i) => b.onclick = () => {
  vs.forEach((v, k) => { v.hidden = k !== i; if (k !== i && v.querySelector('.crop')) { v.querySelector('.crop').remove(); v.classList.remove('ok') } });
  $$('button', t).forEach(x => x.classList.toggle('on', x === b)); load(vs[i]);
}) });
// лента видео: листается мышкой, пальцем листается сама
$$('.reel').forEach(r => {
  let x0 = 0, s0 = 0, on = false, moved = false, lastX = 0, lastT = 0, speed = 0;
  r.addEventListener('dragstart', e => e.preventDefault());
  r.addEventListener('pointerdown', e => { moved = false; if (e.pointerType !== 'mouse' || e.button) return; on = true; x0 = lastX = e.clientX; s0 = r.scrollLeft; lastT = e.timeStamp; speed = 0 });
  r.addEventListener('pointermove', e => {
    if (!on) return;
    if (!e.buttons) return end();
    if (!moved && Math.abs(e.clientX - x0) < 6) return;
    if (!moved) { moved = true; r.setPointerCapture(e.pointerId); r.classList.add('drag') }
    speed = .7 * speed + .3 * (lastX - e.clientX) / Math.max(1, e.timeStamp - lastT); lastX = e.clientX; lastT = e.timeStamp;
    r.scrollLeft = s0 + x0 - e.clientX;
  });
  const end = () => {
    if (!on) return; on = false; if (!moved) return;
    const pad = r.children[0].offsetLeft, want = r.scrollLeft + speed * 260, max = r.scrollWidth - r.clientWidth;
    const to = [...r.children].map(c => Math.min(max, c.offsetLeft - pad)).reduce((a, b) => Math.abs(b - want) < Math.abs(a - want) ? b : a);
    r.scrollTo({ left: to, behavior: calm ? 'auto' : 'smooth' });
    setTimeout(() => r.classList.remove('drag'), 600);
  };
  r.addEventListener('pointerup', end); r.addEventListener('pointercancel', end);
  r.addEventListener('click', e => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false } }, true);
});
// цифры прокручиваются, как на табло
const roll = (el, txt, from) => {
  if (calm) { el.textContent = txt; return }
  const old = from ? from.replace(/\D/g, '') : ''; let i = 0; el.textContent = ''; el.setAttribute('aria-label', txt); el.dataset.t = txt;
  const total = (txt.match(/\d/g) || []).length;
  for (const ch of txt) {
    if (!/\d/.test(ch)) { el.append(ch === ' ' ? '\u00a0' : ch); continue }
    const was = old.length === total ? +old[i] : 0, box = document.createElement('span'), col = document.createElement('span');
    box.className = 'rl'; box.setAttribute('aria-hidden', 'true'); col.style.setProperty('--i', i++);
    const seq = old.length === total ? [was] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9].slice(0, 11 + +ch);
    if (old.length === total) for (let k = was; k !== +ch;) { k = (k + 1) % 10; seq.push(k) }
    seq.forEach(d => { const q = document.createElement('span'); q.textContent = d; col.append(q) });
    box.append(col); el.append(box);
    requestAnimationFrame(() => requestAnimationFrame(() => col.style.transform = `translateY(${-(seq.length - 1) * 1.2}em)`));
  }
};
const nums = $$('[data-n]'), no = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { no.unobserve(e.target); e.target.dataset.ok = 1; roll(e.target, e.target.dataset.t || e.target.textContent) } }));
nums.forEach(n => { n.dataset.t = n.textContent; no.observe(n) });
const setNum = (el, txt) => { const p = el.dataset.t; if (p === txt) return; el.dataset.t = txt; if (!el.dataset.ok) { el.textContent = txt; return }
  const v = s => +s.replace(/[^\d,.-]/g, '').replace(',', '.'); roll(el, txt, p); el.classList.remove('fl-up', 'fl-dn'); void el.offsetWidth; el.classList.add(v(txt) >= v(p) ? 'fl-up' : 'fl-dn') };
// крипта: живые цены и графики
const ID = { BTC: 'bitcoin', ETH: 'ethereum', SOL: 'solana' }, coins = $$('.coin'), hist = {}, now = {};
let range = 7;
const usd = v => '$' + v.toLocaleString('ru-RU', { maximumFractionDigits: v < 1000 ? 2 : 0, minimumFractionDigits: v < 1000 ? 2 : 0 });
const pct = p => (p < 0 ? '−' : '+') + Math.abs(p).toFixed(1).replace('.', ',') + '%';
const when = (t, r) => new Date(t).toLocaleString('ru-RU', r === 30 ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const paint = (e, txt, p) => { e.textContent = txt; e.classList.toggle('up', p >= 0); e.classList.toggle('dn', p < 0) };
const draw = (c, k) => {
  const all = hist[k]?.[range === 30 ? 30 : 7]; if (!all) return;
  const pts = range === 1 ? all.filter(p => p[0] > Date.now() - 864e5) : all; if (pts.length < 3) return;
  const v = pts.map(p => p[1]), lo = Math.min(...v), hi = Math.max(...v), W = 600, H = 150, x = i => i / (pts.length - 1) * W, y = q => 14 + (hi - q) / (hi - lo || 1) * (H - 34);
  const up = v[v.length - 1] >= v[0], d = v.map((q, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(q).toFixed(1)).join(''), box = c.querySelector('.chart');
  box.className = 'chart ' + (up ? 'up' : 'dn');
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="График ${k}"><defs><linearGradient id="g${k}" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".32"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs><path class="fa" d="${d}L${W} ${H}L0 ${H}Z" fill="url(#g${k})"/><line class="bs" x1="0" x2="${W}" y1="${y(v[0])}" y2="${y(v[0])}"/><path class="ln" pathLength="1" d="${d}"/></svg><i class="dot" style="left:calc(100% - 9px);top:${y(v[v.length - 1]) / H * 100}%"></i><div class="tip"><span></span></div>`;
  const tip = box.querySelector('.tip'), tx = tip.firstChild;
  box.onpointermove = e => { const b = box.getBoundingClientRect(), i = Math.max(0, Math.min(pts.length - 1, Math.round((e.clientX - b.left) / b.width * (pts.length - 1)))); tip.classList.add('on'); tip.style.left = i / (pts.length - 1) * 100 + '%'; tx.textContent = usd(v[i]) + ', ' + when(pts[i][0], range); const f = i / (pts.length - 1); tx.style.translate = (f < .3 ? -4 : f > .7 ? -96 : -50) + '% 0' };
  box.onpointerleave = () => tip.classList.remove('on');
  c.querySelector('.hl').innerHTML = `<span>мин. ${usd(lo)}</span><span>макс. ${usd(hi)}</span>`;
  paint(c.querySelector('.chg'), pct((v[v.length - 1] / v[0] - 1) * 100), v[v.length - 1] - v[0]);
};
const drawAll = () => coins.forEach(c => draw(c, c.dataset.coin));
const API = 'https://api.coingecko.com/api/v3/', get = u => fetch(u).then(r => r.ok ? r.json() : Promise.reject(r.status));
const pull = async first => {
  try {
    const m = await get(API + 'coins/markets?vs_currency=usd&ids=' + Object.values(ID).join() + '&sparkline=' + first);
    m.forEach(q => { const k = Object.keys(ID).find(z => ID[z] === q.id); if (!k) return; now[k] = q.current_price;
      if (q.sparkline_in_7d) { const p = q.sparkline_in_7d.price, end = Date.parse(q.last_updated) || Date.now(); (hist[k] ||= {})[7] = [...p.map((v, i) => [end - (p.length - i) * 36e5, v]), [end, q.current_price]] }
      $$(`[data-coin="${k}"] .num,[data-s="${k}"] .num`).forEach(n => setNum(n, usd(q.current_price)));
      const s = document.querySelector(`[data-s="${k}"] i`); if (s && q.price_change_percentage_24h != null) paint(s, pct(q.price_change_percentage_24h), q.price_change_percentage_24h);
    });
    if (first) seen(drawAll); document.querySelector('.live').hidden = false; return true;
  } catch (e) { document.querySelector('.live').hidden = true; return false }
};
const seen = f => { const o = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { o.disconnect(); f() } }, { threshold: .15 }); o.observe(document.querySelector('.coins')) };
$$('.ranges button').forEach(b => b.onclick = async () => {
  range = +b.dataset.r; $$('.ranges button').forEach(x => x.classList.toggle('on', x === b));
  if (range === 30) await Promise.all(coins.map(async c => { const k = c.dataset.coin; if (hist[k]?.[30]) return; try { (hist[k] ||= {})[30] = (await get(API + 'coins/' + ID[k] + '/market_chart?vs_currency=usd&days=30')).prices } catch (e) {} }));
  if (range === +b.dataset.r) drawAll();
});
if (coins.length) {
  (async () => { if (!await pull(true)) setTimeout(() => pull(true), 25000) })();
  setInterval(() => { if (!document.hidden) pull(!Object.keys(hist).length) }, 60000);
}
// страх и жадность
const fb = document.querySelector('.fearbox');
if (fb) {
  const set = v => fb.style.setProperty('--r', v * 1.8 - 90 + 'deg');
  const fo = new IntersectionObserver(es => { if (!es[0].isIntersecting) return; fo.disconnect(); set(+fb.dataset.v);
    get('https://api.alternative.me/fng/?limit=30').then(j => { const d = j.data.map(x => +x.value).reverse(); if (d.length < 5) return; const v = d[d.length - 1];
      const word = v < 25 ? 'крайний страх' : v < 45 ? 'страх' : v < 56 ? 'нейтрально' : v < 76 ? 'жадность' : 'крайняя жадность';
      set(v); setNum(fb.querySelector('.num'), '' + v); fb.querySelector('.gauge p>span').textContent = word + ', за 30 дней:';
      fb.querySelector('.fh').innerHTML = d.map((q, i) => `<i title="${q}" style="--h:${q / Math.max(...d) * 100};--i:${i};background:hsl(${q * 1.35} 62% 45%)"></i>`).join('') }).catch(() => {}) }, { threshold: .3 });
  fo.observe(fb);
}
}
