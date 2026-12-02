// Home wallpaper: clock, date and weather. Runs all day behind your windows, so it does as little as possible:
// the DOM changes once a minute and the weather is fetched every 30 minutes.
(() => {
  'use strict';

  // ---------- Settings (change them from the URL, e.g. ?clock=12&bottom=40) ----------

  const params = new URLSearchParams(location.search);

  const num = (value, min, max) => {
    if (value === null || value.trim() === '') return null;
    const n = Number(value);
    return Number.isFinite(n) && n >= min && n <= max ? n : null;
  };

  const lat = num(params.get('lat'), -90, 90);
  const lon = num(params.get('lon'), -180, 180);
  const custom = lat !== null && lon !== null;

  const CONFIG = {
    place: (params.get('place') || (custom ? '' : 'London')).slice(0, 40),
    lat: custom ? lat : 51.5072,
    lon: custom ? lon : -0.1276,
    hour12: params.get('clock') === '12',
    fahrenheit: params.get('units') === 'f',
  };

  for (const side of ['top', 'right', 'bottom', 'left']) {
    const px = num(params.get(side), 0, 2000);
    if (px !== null) document.documentElement.style.setProperty(`--safe-${side}`, `${px}px`);
  }

  const WEATHER_EVERY = 30 * 60_000;
  const WEATHER_RETRY = 5 * 60_000;
  const CACHE_KEY = `home.weather.${CONFIG.lat},${CONFIG.lon},${CONFIG.fahrenheit ? 'f' : 'c'}`;

  const $ = (id) => document.getElementById(id);
  const el = {
    greeting: $('greeting'),
    place: $('place'),
    clock: $('clock'),
    weekday: $('weekday'),
    day: $('day'),
    weather: $('weather'),
    wxIcon: $('wx-icon'),
    wxTemp: $('wx-temp'),
    wxCond: $('wx-cond'),
    wxRange: $('wx-range'),
    wxHours: $('wx-hours'),
    wxSun: $('wx-sun'),
  };

  el.place.textContent = CONFIG.place || 'Weather';

  // ---------- Clock ----------

  const pad = (n) => String(n).padStart(2, '0');

  function greetingFor(hour) {
    if (hour < 5) return 'Up late';
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    if (hour < 22) return 'Good evening';
    return 'Good night';
  }

  function renderClock(now) {
    const h = now.getHours();
    const m = pad(now.getMinutes());
    if (CONFIG.hour12) {
      const h12 = h % 12 || 12;
      el.clock.innerHTML = `${h12}:${m}<span class="ampm">${h < 12 ? 'AM' : 'PM'}</span>`;
    } else {
      el.clock.textContent = `${pad(h)}:${m}`;
    }
    el.clock.setAttribute('datetime', now.toISOString());
    el.greeting.textContent = greetingFor(h);
    el.weekday.textContent = now.toLocaleDateString('en-GB', { weekday: 'long' });
    el.day.textContent = now.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
  }

  // ---------- Background colours follow the sun ----------

  let sunTimes = null; // { rise: ms, set: ms } for today, once the weather has loaded

  function periodFor(now) {
    const t = now.getTime();
    if (sunTimes) {
      const hour = 3_600_000;
      if (t >= sunTimes.rise - hour && t < sunTimes.rise + 1.5 * hour) return 'dawn';
      if (t >= sunTimes.rise + 1.5 * hour && t < sunTimes.set - 1.5 * hour) return 'day';
      if (t >= sunTimes.set - 1.5 * hour && t < sunTimes.set + hour) return 'dusk';
      return 'night';
    }
    const h = now.getHours();
    if (h >= 6 && h < 9) return 'dawn';
    if (h >= 9 && h < 16) return 'day';
    if (h >= 16 && h < 19) return 'dusk';
    return 'night';
  }

  // ---------- Weather icons (drawn here so there is nothing else to load) ----------

  const INK = '#160b2b';
  const S = `stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;

  function sun(cx, cy, r) {
    let rays = '';
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const x1 = cx + Math.cos(a) * (r + 4), y1 = cy + Math.sin(a) * (r + 4);
      const x2 = cx + Math.cos(a) * (r + 9), y2 = cy + Math.sin(a) * (r + 9);
      rays += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>`;
    }
    return `<g ${S}>${rays}<circle cx="${cx}" cy="${cy}" r="${r}" fill="#ffb800"/></g>`;
  }

  const moon = (dx = 0, dy = 0, s = 1) =>
    `<path transform="translate(${dx} ${dy}) scale(${s})" d="M38 10a22 22 0 1 0 16 34A17 17 0 0 1 38 10z" fill="#ffe7a3" ${S}/>`;

  const cloud = (dx = 0, dy = 0, fill = '#ffffff') =>
    `<path transform="translate(${dx} ${dy})" d="M17 47H46A10 10 0 0 0 46 27A13 13 0 0 0 21 25A11 11 0 0 0 17 47Z" fill="${fill}" ${S}/>`;

  const drops = (color, short) =>
    [20, 31, 42]
      .map((x) => `<line x1="${x}" y1="${short ? 50 : 48}" x2="${x - 3}" y2="${short ? 55 : 59}" stroke="${color}" stroke-width="4" stroke-linecap="round"/>`)
      .join('');

  const flakes = () =>
    [20, 32, 44]
      .map((x, i) => `<circle cx="${x}" cy="${i % 2 ? 57 : 52}" r="3.2" fill="#ffffff" ${S} stroke-width="2"/>`)
      .join('');

  const ICONS = {
    clear: (day) => (day ? sun(32, 32, 13) : moon()),
    partly: (day) => (day ? sun(23, 22, 9) : moon(-8, -6, 0.75)) + cloud(4, 6),
    cloud: () => cloud(-4, 2, '#e9e4f5') + cloud(4, 6),
    fog: () =>
      cloud(0, -4) +
      `<g stroke="${INK}" stroke-width="3" stroke-linecap="round"><line x1="12" y1="52" x2="50" y2="52"/><line x1="18" y1="59" x2="56" y2="59"/></g>`,
    drizzle: () => cloud(0, -8) + drops('#00a6ff', true),
    rain: () => cloud(0, -8) + drops('#00a6ff', false),
    snow: () => cloud(0, -8) + flakes(),
    storm: () =>
      cloud(0, -8) + `<path d="M34 42l-8 11h6l-3 9 11-13h-6l4-7z" fill="#ffd400" ${S} stroke-width="2.5"/>`,
  };

  // WMO weather codes, as used by Open-Meteo
  function describe(code) {
    const c = Number(code);
    if (c === 0) return ['Clear', 'clear'];
    if (c === 1) return ['Mostly clear', 'clear'];
    if (c === 2) return ['Partly cloudy', 'partly'];
    if (c === 3) return ['Cloudy', 'cloud'];
    if (c === 45 || c === 48) return ['Foggy', 'fog'];
    if (c === 51 || c === 53) return ['Drizzle', 'drizzle'];
    if (c === 55) return ['Heavy drizzle', 'drizzle'];
    if (c === 56 || c === 57) return ['Freezing drizzle', 'drizzle'];
    if (c === 61) return ['Light rain', 'rain'];
    if (c === 63) return ['Rain', 'rain'];
    if (c === 65) return ['Heavy rain', 'rain'];
    if (c === 66 || c === 67) return ['Freezing rain', 'rain'];
    if (c === 71) return ['Light snow', 'snow'];
    if (c === 73) return ['Snow', 'snow'];
    if (c === 75) return ['Heavy snow', 'snow'];
    if (c === 77) return ['Snow grains', 'snow'];
    if (c === 80) return ['Light showers', 'rain'];
    if (c === 81) return ['Showers', 'rain'];
    if (c === 82) return ['Heavy showers', 'rain'];
    if (c === 85 || c === 86) return ['Snow showers', 'snow'];
    if (c === 95) return ['Thunderstorms', 'storm'];
    if (c === 96 || c === 99) return ['Thunder and hail', 'storm'];
    return ['—', 'cloud'];
  }

  const icon = (code, isDay) => {
    const kind = describe(code)[1];
    return `<svg viewBox="0 0 64 64" aria-hidden="true">${ICONS[kind](isDay)}</svg>`;
  };

  // ---------- Weather ----------

  let weather = null; // last good response, with fetchedAt
  let weatherTimer = null;

  function readCache() {
    try {
      const saved = JSON.parse(localStorage.getItem(CACHE_KEY));
      if (saved && Date.now() - saved.fetchedAt < 3 * 3_600_000) return saved;
    } catch {
      /* storage can be unavailable; the page works without it */
    }
    return null;
  }

  function writeCache(data) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(data));
    } catch {
      /* ignore */
    }
  }

  function scheduleWeather(delay) {
    clearTimeout(weatherTimer);
    weatherTimer = setTimeout(loadWeather, delay);
  }

  async function loadWeather() {
    const url = new URL('https://api.open-meteo.com/v1/forecast');
    url.search = new URLSearchParams({
      latitude: CONFIG.lat,
      longitude: CONFIG.lon,
      current: 'temperature_2m,apparent_temperature,weather_code,is_day',
      hourly: 'temperature_2m,weather_code,precipitation_probability,is_day',
      daily: 'temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max',
      temperature_unit: CONFIG.fahrenheit ? 'fahrenheit' : 'celsius',
      timezone: 'auto',
      timeformat: 'unixtime',
      forecast_days: '2',
    });
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(15_000), cache: 'no-store' });
      if (!res.ok) throw new Error(`Weather answered ${res.status}`);
      const data = await res.json();
      if (!data.current || !data.hourly || !data.daily) throw new Error('Weather response was incomplete');
      data.fetchedAt = Date.now();
      weather = data;
      writeCache(data);
      lastMinute = ''; // redraw now, and let the colours follow the real sunrise and sunset
      tick();
      scheduleWeather(WEATHER_EVERY);
    } catch (err) {
      console.warn('Weather failed:', err);
      if (!weather) {
        el.weather.dataset.state = 'error';
        el.wxCond.textContent = 'Weather is unavailable';
        el.wxRange.textContent = 'Trying again shortly';
      }
      scheduleWeather(WEATHER_RETRY);
    }
  }

  function renderWeather(now) {
    if (!weather) return;
    const { current, hourly, daily } = weather;
    const tz = weather.timezone || undefined;
    const timeFmt = new Intl.DateTimeFormat('en-GB', { hour: CONFIG.hour12 ? 'numeric' : '2-digit', minute: '2-digit', hour12: CONFIG.hour12, timeZone: tz });
    const time = (ms) => timeFmt.format(ms).replace(/\s(?=[ap]m)/i, '').toLowerCase();
    const hourFmt = new Intl.DateTimeFormat('en-GB', CONFIG.hour12 ? { hour: 'numeric', hour12: true, timeZone: tz } : { hour: '2-digit', hour12: false, timeZone: tz });
    const deg = (t) => `${Math.round(t)}°`;
    const nowSec = now.getTime() / 1000;

    el.weather.dataset.state = 'ready';
    el.wxIcon.innerHTML = icon(current.weather_code, current.is_day === 1);
    el.wxTemp.textContent = deg(current.temperature_2m);
    el.wxCond.textContent = describe(current.weather_code)[0];

    // daily.time holds local midnights: use tomorrow's entry once the date has rolled over
    const d = daily.time.length > 1 && nowSec >= daily.time[1] ? 1 : 0;
    const rain = daily.precipitation_probability_max?.[d];
    const parts = [`H ${deg(daily.temperature_2m_max[d])}`, `L ${deg(daily.temperature_2m_min[d])}`, `Feels ${deg(current.apparent_temperature)}`];
    if (Number.isFinite(rain) && rain >= 20) parts.push(`Rain ${rain}%`);
    el.wxRange.textContent = parts.join(' · ');

    // Next six hours
    const start = hourly.time.findIndex((t) => t > nowSec);
    const items = [];
    if (start >= 0) {
      for (let i = start; i < Math.min(start + 6, hourly.time.length); i++) {
        const p = hourly.precipitation_probability?.[i];
        const t = new Date(hourly.time[i] * 1000);
        items.push(
          `<li><span class="h">${hourFmt.format(t).replace(/\s/g, '').toLowerCase()}</span>` +
            `<span class="i">${icon(hourly.weather_code[i], hourly.is_day?.[i] === 1)}</span>` +
            `<span class="t">${deg(hourly.temperature_2m[i])}</span>` +
            `<span class="r">${Number.isFinite(p) && p >= 30 ? `${p}%` : ''}</span></li>`,
        );
      }
    }
    el.wxHours.innerHTML = items.join('');

    // Sunrise and sunset, and the colours follow them
    const rise = daily.sunrise[d] * 1000;
    const set = daily.sunset[d] * 1000;
    sunTimes = { rise, set };
    el.wxSun.textContent = now.getTime() < set
      ? `Sunrise ${time(rise)} · Sunset ${time(set)}`
      : `Sunset was ${time(set)} · Sunrise ${time((daily.sunrise[d + 1] ?? daily.sunrise[d]) * 1000)}`;
  }

  // ---------- Tick ----------

  let lastMinute = '';
  let lastTick = Date.now();

  function tick() {
    const now = new Date();
    const minute = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()} ${now.getHours()}:${now.getMinutes()}`;

    // The Mac was asleep: catch up on the weather straight away if it is out of date
    if (now.getTime() - lastTick > 2 * 60_000 && (!weather || now.getTime() - weather.fetchedAt > WEATHER_EVERY)) {
      scheduleWeather(1_000);
    }
    lastTick = now.getTime();

    if (minute === lastMinute) return;
    lastMinute = minute;
    renderClock(now);
    renderWeather(now);
    const period = periodFor(now);
    if (document.body.dataset.period !== period) document.body.dataset.period = period;
  }

  weather = readCache();
  tick();
  setInterval(tick, 1_000);
  scheduleWeather(weather ? Math.max(0, weather.fetchedAt + WEATHER_EVERY - Date.now()) : 0);
})();
