/* 节气历：二十四节气字幕、随节气变化的天气、可拖动的全年时间轴。 */
(() => {
  'use strict';
  const V = window.Valley;
  if (!V || !V.api) return;
  const { setSeason, setTod, setWeather, state: S } = V.api;
  const lang = new URLSearchParams(location.search).get('lang') || document.documentElement.lang || navigator.language || 'en';
  const zh = lang.startsWith('zh');
  const START = 0.34; /* 与 main.js 的开场时刻一致 */

  /* 名称、英文名、中文短句、英文短句、天气 */
  const TERMS = [
    ['立春', 'Spring Begins', '风先软了下来', 'The wind softens first', 'clear'],
    ['雨水', 'Rain Water', '雨把山洗了一遍', 'Rain rinses the hills', 'rain'],
    ['惊蛰', 'Insects Wake', '远处滚过第一声雷', 'The first thunder rolls in', 'storm'],
    ['春分', 'Spring Equinox', '昼与夜一样长', 'Day and night stand even', 'clear'],
    ['清明', 'Clear and Bright', '雾里有人家', 'Houses inside the mist', 'fog'],
    ['谷雨', 'Grain Rain', '雨落下来，种子醒了', 'Seeds wake under the rain', 'rain'],
    ['立夏', 'Summer Begins', '树影一天比一天浓', 'Shade grows thicker daily', 'clear'],
    ['小满', 'Grain Fills', '河水涨到刚刚好', 'The river is just full enough', 'rain'],
    ['芒种', 'Grain in Ear', '忙到天黑才点灯', 'Lamps come on late', 'clear'],
    ['夏至', 'Summer Solstice', '这是最长的一天', 'The longest day', 'clear'],
    ['小暑', 'Minor Heat', '萤火虫比星星近', 'Fireflies, closer than stars', 'clear'],
    ['大暑', 'Major Heat', '一场急雨压住暑气', 'A sudden storm breaks the heat', 'storm'],
    ['立秋', 'Autumn Begins', '第一片叶子先走了', 'One leaf leaves early', 'clear'],
    ['处暑', 'Heat Ends', '晚风可以加件衣', 'Evenings ask for a coat', 'clear'],
    ['白露', 'White Dew', '清晨的河面起雾', 'Mist on the morning river', 'fog'],
    ['秋分', 'Autumn Equinox', '把灯放给远方', 'Send a lantern far away', 'clear'],
    ['寒露', 'Cold Dew', '露水凉，月亮亮', 'Cold dew, bright moon', 'clear'],
    ['霜降', 'Frost Falls', '山一夜换了颜色', 'The hills turn overnight', 'fog'],
    ['立冬', 'Winter Begins', '炊烟升得很慢', 'Chimney smoke rises slowly', 'clear'],
    ['小雪', 'Minor Snow', '雪试探着落下来', 'Snow tries its first fall', 'snow'],
    ['大雪', 'Major Snow', '世界忽然安静', 'The world goes quiet', 'snow'],
    ['冬至', 'Winter Solstice', '最长的夜，窗最暖', 'Longest night, warmest windows', 'clear'],
    ['小寒', 'Minor Cold', '河面收起了声音', 'The river hushes', 'snow'],
    ['大寒', 'Major Cold', '再冷一点，春天就到了', 'A little colder, then spring', 'clear'],
  ];

  const el = (tag, cls, parent) => {
    const node = document.createElement(tag);
    node.className = cls;
    if (parent) parent.appendChild(node);
    return node;
  };
  const card = el('div', 'almanac-card', document.body);
  const name = el('p', 'almanac-name', card);
  const line = el('p', 'almanac-line', card);
  const bar = el('div', 'almanac-bar', document.body);
  const range = el('input', '', bar);
  range.type = 'range';
  range.min = '0';
  range.max = '959';
  range.setAttribute('aria-label', zh ? '拖动穿越一年' : 'Scrub through the year');
  const marks = el('div', 'almanac-marks', bar);
  for (const t of zh ? ['春', '夏', '秋', '冬'] : ['Spring', 'Summer', 'Autumn', 'Winter']) el('span', '', marks).textContent = t;

  const dayFraction = () => (S.auto ? Math.min(S.dayClock, 0.999) : (S.tod - START + 1) % 1);
  let shown = -1, hideTimer = 0, dragging = false;

  function show(i) {
    const t = TERMS[i];
    name.textContent = zh ? t[0] : t[1];
    line.textContent = zh ? t[2] : t[3];
    card.classList.add('is-visible');
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => card.classList.remove('is-visible'), 5200);
  }

  function tick() {
    const year = (S.season + dayFraction()) / 4;
    const i = Math.min(23, Math.floor(year * 24));
    if (!dragging) range.value = String(Math.floor(year * 960));
    if (i === shown) return;
    shown = i;
    show(i);
    if (S.auto) setWeather(TERMS[i][4]);
  }

  range.addEventListener('input', () => {
    dragging = true;
    const v = Number(range.value) / 960 * 4;
    const season = Math.floor(v), frac = v - season;
    setSeason(season);
    S.dayClock = frac;
    setTod(START + frac);
    tick();
  });
  for (const type of ['change', 'pointerup', 'pointercancel']) {
    range.addEventListener(type, () => { dragging = false; range.blur(); });
  }

  /* 开场先给作品名，再进入节气 */
  name.textContent = zh ? '山谷一年' : 'A Year in the Valley';
  line.textContent = zh ? '拖动时间轴，走过二十四节气' : 'Drag the timeline through 24 solar terms';
  card.classList.add('is-visible');
  setTimeout(() => { tick(); setInterval(tick, 250); }, 3600);
})();
