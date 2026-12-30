{ // погода: живой прогноз NWS (api.weather.gov)
const root = document.getElementById('weather');
if (root) (async () => {
  const lat = +root.dataset.lat, lon = +root.dataset.lon, TZ = 'America/New_York', $ = s => root.querySelector(s);
  const get = u => fetch(u, { headers: { Accept: 'application/geo+json' } }).then(r => r.ok ? r.json() : Promise.reject(r.status));
  const kind = t => /thunder/i.test(t) ? 'storm' : /rain|shower|drizzle/i.test(t) ? 'rain' : /fog|haze|mist/i.test(t) ? 'fog' : /mostly cloudy|^cloudy|overcast/i.test(t) ? 'clouds' : /partly|mostly (sunny|clear)/i.test(t) ? 'partly' : 'clear';
  const word = { storm: 'Гроза', rain: 'Дождь', fog: 'Туман', clouds: 'Облачно', partly: 'Переменная облачность', clear: 'Ясно' };
  const sun = '<g class="s"><circle cx="16" cy="16" r="6.5" fill="#ffcf33"/><path d="M16 2v5M16 25v5M2 16h5M25 16h5M6 6l3.5 3.5M22.500 22.500 26 26M6 26l3.500-3.500M22.500 9.500 26 6" stroke="#ffcf33" stroke-width="2.4" stroke-linecap="round"/></g>';
  const moon = '<path d="M21 4a12.500 12.500 0 1 0 7 18A11 11 0 0 1 21 4z" fill="#ffe08a"/>', cloud = (f = '#dfe8ee') => `<path d="M9 26a6 6 0 0 1 0-12 8 8 0 0 1 15.200 1.500A5.300 5.300 0 0 1 24 26z" fill="${f}"/>`;
  const small = g => `<g transform="translate(9 -3) scale(.7)">${g}</g>`;
  const icon = (k, d) => '<svg viewBox="0 0 32 32" aria-hidden="true">' + ({ clear: d ? sun : moon, partly: small(d ? sun : moon) + cloud(), clouds: cloud('#b9c7d1'), fog: cloud('#b9c7d1') + '<path d="M5 30h22" stroke="#b9c7d1" stroke-width="2"/>', rain: `<g transform="translate(0 -5)">${cloud('#b9c7d1')}</g><path d="M11 24l-2 5M17 24l-2 5M23 24l-2 5" stroke="#5bb8f5" stroke-width="2.400" stroke-linecap="round"/>`, storm: `<g transform="translate(0 -5)">${cloud('#93a3af')}</g><path d="M17 20l-5 6h4l-2 5 6-7h-4z" fill="#ffcf33"/>` })[k] + '</svg>';
  const fmt = (d, o) => new Date(d).toLocaleString('ru-RU', { timeZone: TZ, ...o }), C = f => Math.round((f - 32) / 1.8);
  // восход и закат
  const rise = up => { const now = new Date(), R = Math.PI / 180, n = Math.floor((Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 12) - 946728000000) / 864e5), J = n - lon / 360, M = (357.5291 + .98560028 * J) % 360,
    L = (M + 1.9148 * Math.sin(M * R) + .02 * Math.sin(2 * M * R) + 282.9372) % 360, tr = J + .0053 * Math.sin(M * R) - .0069 * Math.sin(2 * L * R), dec = Math.asin(Math.sin(L * R) * Math.sin(23.44 * R)),
    H = Math.acos((Math.sin(-.833 * R) - Math.sin(lat * R) * Math.sin(dec)) / (Math.cos(lat * R) * Math.cos(dec))) / R / 360; return 946728000000 + (tr + (up ? -H : H)) * 864e5 };
  const up = rise(true), down = rise(false), t = Date.now(), f = (t - up) / (down - up), night = f < -.02 || f > 1.02;
  root.classList.toggle('night', night); root.classList.toggle('dusk', !night && (f < .07 || f > .93));
  const g = night ? .6 : Math.max(0, Math.min(1, f)); if (innerWidth > 760) { root.style.setProperty('--x', 28 + g * 9 + '%'); root.style.setProperty('--y', 50 - Math.sin(g * Math.PI) * 32 + '%') }
  try {
    const p = (await get(`https://api.weather.gov/points/${lat},${lon}`)).properties;
    const [hj, dj] = await Promise.all([get(p.forecastHourly), get(p.forecast)]);
    const hs = hj.properties.periods.filter(h => Date.parse(h.endTime) > t).slice(0, 25), n = hs[0], k = kind(n.shortForecast), pop = x => x.probabilityOfPrecipitation?.value || 0;
    root.dataset.sky = k === 'partly' ? 'partly' : k;
    const num = $('.big .num'); num.dataset.t = String(C(n.temperature)); num.removeAttribute('aria-label'); num.textContent = C(n.temperature); $('.big small').textContent = n.temperature + '°F'; $('.wt').textContent = word[k] + ' сейчас';
    const dir = { N: 'северный', S: 'южный', E: 'восточный', W: 'западный', NW: 'северо-западный', NE: 'северо-восточный', SW: 'юго-западный', SE: 'юго-восточный' }, q = n.windDirection || '', wd = dir[q] || dir[q.slice(1)] || '';
    const hm = { hour: 'numeric', minute: '2-digit' };
    $('.wf').innerHTML = [`Ветер <b>${Math.round(parseInt(n.windSpeed) * 1.609)} км/ч</b>${wd ? ', ' + wd : ''}`, n.relativeHumidity?.value != null ? `Влажность <b>${n.relativeHumidity.value}%</b>` : '', `Дождь <b>${Math.max(...hs.slice(0, 12).map(pop))}%</b>`, `Восход <b>${fmt(up, hm)}</b>`, `Закат <b>${fmt(down, hm)}</b>`].filter(Boolean).map(x => `<li>${x}</li>`).join('');
    // часы
    const W = 880, v = hs.map(h => C(h.temperature)), lo = Math.min(...v), hi = Math.max(...v), x = i => 26 + i * (W - 52) / (hs.length - 1), y = a => 74 + (hi - a) / (hi - lo || 1) * 66;
    let d = `M${x(0)} ${y(v[0])}`; for (let i = 1; i < v.length; i++) { const m = (x(i - 1) + x(i)) / 2; d += `C${m} ${y(v[i - 1])} ${m} ${y(v[i])} ${x(i)} ${y(v[i])}` }
    $('.hc').innerHTML = `<svg viewBox="0 0 ${W} 210" role="img" aria-label="Температура по часам: от ${lo} до ${hi} градусов"><defs><linearGradient id="wgr" x2="0" y2="1"><stop stop-color="#ffd76a" stop-opacity=".75"/><stop offset="1" stop-color="#ffd76a" stop-opacity="0"/></linearGradient></defs><path d="${d}V176H${x(0)}Z" fill="url(#wgr)"/><path pathLength="1" class="wl" d="${d}" fill="none" stroke="#ffd76a" stroke-width="4" stroke-linecap="round"/>` +
      hs.map((h, i) => i % 3 ? '' : `<text x="${x(i)}" y="${y(v[i]) - 14}">${v[i]}°</text><circle cx="${x(i)}" cy="${y(v[i])}" r="4.500" fill="#fff"/><svg x="${x(i) - 13}" y="${y(v[i]) - 58}" width="26" height="26" viewBox="0 0 32 32">${icon(kind(h.shortForecast), h.isDaytime).replace(/<\/?svg[^>]*>/g, '')}</svg><text class="h" x="${x(i)}" y="196">${i ? fmt(h.startTime, { hour: '2-digit', minute: '2-digit' }) : 'сейчас'}</text>` + (pop(h) >= 15 ? `<text class="p" x="${x(i)}" y="170">${pop(h)}%</text>` : '')).join('') + '</svg>';
    // дни
    const days = {}; dj.properties.periods.forEach(a => { const key = fmt(a.startTime, { day: 'numeric', month: 'numeric' }), o = days[key] ||= { d: a.startTime, pop: 0 }; if (a.isDaytime) { o.hi = C(a.temperature); o.k = kind(a.shortForecast) } else { o.lo = C(a.temperature); o.k ||= kind(a.shortForecast) } o.pop = Math.max(o.pop, pop(a)) });
    const D = Object.values(days).slice(0, 7); D[0].hi ??= Math.max(...v.slice(0, 8));
    $('.wd').innerHTML = D.map((o, i) => `<li><em>${i ? i === 1 ? 'Завтра' : fmt(o.d, { weekday: 'short', day: 'numeric' }) : 'Сегодня'}</em><i class="wi" title="${word[o.k]}">${icon(o.k, true)}</i><b>${o.hi}°</b><s>${o.lo != null ? o.lo + '°' : ''}</s><u>${o.pop >= 15 ? 'дождь ' + o.pop + '%' : ''}</u></li>`).join('');
    const c = document.querySelector('.bar .wx'); c.querySelector('.wi').innerHTML = icon(k, n.isDaytime); c.querySelector('b').textContent = C(n.temperature) + '°'; c.querySelector('span').textContent = word[k].toLowerCase();
  } catch (e) { root.dataset.off = e }
})();
}
