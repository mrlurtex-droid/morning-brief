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
  cr.append(f); v.append(cr); fit(v);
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
}
