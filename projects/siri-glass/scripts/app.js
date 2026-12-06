/* Siri Glass · 交互与编排
 *
 * 界面流程（对齐 iOS 26/27 的 Apple Intelligence 交互）：
 *   待机 → 唤醒（灵动岛扩张 + 液滴倾泻 + 屏幕光晕）→ 聆听 → 思考 → 回答 → 收起
 *
 * 本作品是纯界面演示：没有模型、没有云端、没有网络请求。
 * 回复内容是预先写好的演示脚本，麦克风只在本机测音量，不上传任何音频。
 */

(function () {
  'use strict';

  const doc = document;
  const $ = function (sel) { return doc.querySelector(sel); };

  /* ───────────────────────── 演示脚本 ───────────────────────── */

  const SCENES = [
    {
      id: 'weather',
      chip: '今天天气怎么样',
      transcript: '今天天气怎么样？',
      thinking: 950,
      answer: '今天多云转晴，气温 18–24 度。下午三点有阵雨，出门记得带伞。',
      speech: '今天多云转晴，气温十八到二十四度。下午三点有阵雨，出门记得带伞。',
      card: 'weather'
    },
    {
      id: 'timer',
      chip: '设一个 10 分钟计时器',
      transcript: '帮我设一个 10 分钟的计时器',
      thinking: 700,
      answer: '好，10 分钟倒计时已经开始了。',
      speech: '好，十分钟倒计时已经开始了。',
      card: 'timer'
    },
    {
      id: 'schedule',
      chip: '总结一下本周行程',
      transcript: '总结一下我这周的行程',
      thinking: 1200,
      answer: '这周有 4 个安排。周三下午两点产品评审，周四晚上有同学聚，周六上午去美术馆。',
      speech: '这周有四个安排。周三下午两点产品评审，周四晚上有同学聚，周六上午去美术馆。',
      card: 'schedule'
    },
    {
      id: 'joke',
      chip: '讲个冷笑话',
      transcript: '讲个冷笑话吧',
      thinking: 600,
      answer: '玻璃为什么去酒吧？因为它想让自己看起来有点醉。',
      speech: '玻璃为什么去酒吧？因为它想让自己看起来有点醉。',
      card: null
    }
  ];

  const KEYWORDS = [
    { scene: 'weather', words: ['天气', '气温', '下雨', '雨', '冷', '热', '温度'] },
    { scene: 'timer', words: ['计时', '倒计时', '定时', '闹钟', '分钟'] },
    { scene: 'schedule', words: ['行程', '日程', '安排', '会议', '本周', '这周', '计划'] },
    { scene: 'joke', words: ['笑话', '搞笑', '幽默'] }
  ];

  function matchScene(text) {
    const t = String(text || '');
    for (const k of KEYWORDS) {
      if (k.words.some(function (w) { return t.indexOf(w) >= 0; })) {
        return SCENES.filter(function (s) { return s.id === k.scene; })[0];
      }
    }
    return null;
  }

  /* ───────────────────────── 布局 ───────────────────────── */

  const Layout = {
    islandW: 126, islandH: 37.33, islandTop: 11, radius: 18.67,
    dropR: 101,
    compute() {
      const W = window.innerWidth, H = window.innerHeight;
      const iw = Math.max(112, Math.min(Math.round(W * 0.32), 186));
      const ih = iw * (37.33 / 126);
      const R = Math.max(70, Math.min(Math.round(Math.min(W * 0.24, H * 0.21)), 152));
      this.islandW = iw;
      this.islandH = ih;
      this.islandTop = Math.round(11 * (iw / 126));
      this.radius = ih / 2;
      this.dropR = R;
      this.cx = W / 2;
      this.islandCy = this.islandTop + ih / 2;
      this.islandBottom = this.islandTop + ih;
      this.dropRy = R * 0.74;
      this.dropRx = R;
      this.dropGap = 9;
      this.dropCy = this.islandBottom + this.dropRy + this.dropGap;
      this.dropBottom = this.dropCy + this.dropRy;
      this.dockTop = H - this.dockHeight();
      return this;
    },
    dockHeight() {
      const sheetH = document.getElementById('sheet') && document.getElementById('sheet').classList.contains('is-open')
        ? document.getElementById('sheet').offsetHeight : 0;
      const chips = 52;
      const composer = 58;
      const pad = 22;
      return sheetH + chips + composer + pad * 2;
    }
  };

  /* ───────────────────────── 弹簧 ───────────────────────── */

  function Spring(value, stiffness, damping) {
    this.value = value; this.vel = 0; this.target = value;
    this.k = stiffness || 170; this.d = damping || 22;
  }
  Spring.prototype.set = function (target) { this.target = target; };
  Spring.prototype.jump = function (v) { this.value = v; this.target = v; this.vel = 0; };
  Spring.prototype.step = function (dt) {
    const step = Math.min(dt, 1 / 30);
    const a = this.k * (this.target - this.value) - this.d * this.vel;
    this.vel += a * step;
    this.value += this.vel * step;
    return this.value;
  };

  /* ───────────────────────── 初始化 ───────────────────────── */

  const bgCanvas = $('#bg');
  const bgCtx = bgCanvas.getContext('2d');
  const glassCanvas = $('#glass');

  let renderer = null;
  let rendererError = '';
  try {
    renderer = new window.SiriGlassRenderer.GlassRenderer(glassCanvas);
  } catch (e) {
    rendererError = e.message || String(e);
  }

  const voice = new window.SiriGlassVoice();
  const compact = Math.min(window.innerWidth, window.innerHeight) < 520;
  const baseDpr = Math.min(window.devicePixelRatio || 1, compact ? 1.75 : 2);
  let dpr = baseDpr;
  const quality = { dpr: baseDpr, spec: compact ? 6 : 9, level: compact ? 1 : 2, avg: 16, since: performance.now() };
  const QUALITY = [
    { dpr: baseDpr * 0.7, spec: 4 },
    { dpr: baseDpr * 0.85, spec: 6 },
    { dpr: baseDpr, spec: 9 }
  ];

  let wallpaperStyle = 'aurora';
  let wallpaperSource = null;
  let wallpaperCustom = null;

  const sp = {
    dropAmt: new Spring(0, 150, 19),
    dropScale: new Spring(0.28, 130, 18),
    dropY: new Spring(-1, 120, 17),
    neck: new Spring(0, 160, 20),
    glow: new Spring(0, 120, 21),
    island: new Spring(0, 210, 24),
    sheet: new Spring(0, 150, 22),
    wave: new Spring(0, 90, 18)
  };

  const state = {
    phase: 'idle',
    clock: 0,
    scene: null,
    transcriptDone: false,
    answerDone: false,
    typeT: 0,
    typeTarget: '',
    wobbleDecay: 1,
    timerUntil: 0,
    timerTotal: 0,
    started: false
  };

  /* ───────────────────────── 壁纸 ───────────────────────── */

  function paintWallpaper() {
    const W = Math.max(1, Math.round(window.innerWidth * dpr));
    const H = Math.max(1, Math.round(window.innerHeight * dpr));
    bgCanvas.width = W;
    bgCanvas.height = H;
    bgCanvas.style.width = window.innerWidth + 'px';
    bgCanvas.style.height = window.innerHeight + 'px';
    const source = wallpaperCustom || window.SiriGlassRenderer.buildWallpaper(W, H, wallpaperStyle);
    bgCtx.drawImage(source, 0, 0);
    wallpaperSource = source;
    if (renderer) {
      renderer.setPage(W, H);
      renderer.setWallpaper(source);
    }
  }

  /* ───────────────────────── 卡片 ───────────────────────── */

  function cardWeather() {
    const hours = [
      { t: '现在', v: '21°', i: '☁️' }, { t: '14:00', v: '23°', i: '🌤' },
      { t: '15:00', v: '20°', i: '🌧' }, { t: '16:00', v: '19°', i: '🌧' },
      { t: '17:00', v: '20°', i: '☁️' }, { t: '18:00', v: '18°', i: '🌙' }
    ];
    return '<div class="card card-weather">' +
      '<div class="weather-top"><div><div class="weather-city">上海</div><div class="weather-temp">21°</div></div>' +
      '<div class="weather-meta"><div class="weather-cond">多云转阵雨</div><div class="weather-range">最高 24° 最低 18°</div>' +
      '<div class="weather-badges"><span class="badge">紫外线 3 适中</span><span class="badge">湿度 72%</span></div></div></div>' +
      '<div class="weather-hours">' + hours.map(function (h) {
        return '<div class="hour"><span class="hour-i">' + h.i + '</span><span class="hour-t">' + h.t + '</span><span class="hour-v">' + h.v + '</span></div>';
      }).join('') + '</div></div>';
  }

  function cardTimer() {
    return '<div class="card card-timer">' +
      '<div class="timer-ring"><svg viewBox="0 0 120 120"><circle class="ring-bg" cx="60" cy="60" r="52"></circle>' +
      '<circle class="ring-fg" id="timer-arc" cx="60" cy="60" r="52"></circle></svg>' +
      '<div class="timer-text"><strong id="timer-clock">10:00</strong><span>剩余</span></div></div>' +
      '<div class="timer-side"><div class="timer-title">10 分钟</div><div class="timer-sub">厨房计时器 · 已开始</div>' +
      '<div class="timer-actions"><button type="button" class="mini-btn" data-timer="pause">暂停</button>' +
      '<button type="button" class="mini-btn" data-timer="reset">重置</button>' +
      '<button type="button" class="mini-btn" data-timer="stop">停止</button></div></div></div>';
  }

  function cardSchedule() {
    const rows = [
      { d: '周三', t: '14:00', n: '产品评审', s: '会议室 A · 1 小时', tag: '工作' },
      { d: '周四', t: '19:00', n: '同学聚会', s: '外滩 · 3 小时', tag: '生活' },
      { d: '周六', t: '10:30', n: '美术馆', s: '西岸美术馆 · 2 小时', tag: '生活' }
    ];
    return '<div class="card card-schedule"><div class="card-title">本周 · 4 个安排</div>' +
      rows.map(function (r) {
        return '<div class="row"><div class="row-day"><b>' + r.d + '</b><span>' + r.t + '</span></div>' +
          '<div class="row-main"><div class="row-name">' + r.n + '<em>' + r.tag + '</em></div>' +
          '<div class="row-sub">' + r.s + '</div></div></div>';
      }).join('') + '</div>';
  }

  function buildCard(kind) {
    if (kind === 'weather') return cardWeather();
    if (kind === 'timer') return cardTimer();
    if (kind === 'schedule') return cardSchedule();
    return '';
  }

  /* ───────────────────────── DOM ───────────────────────── */

  const el = {
    ui: $('#ui'),
    islandHit: $('#island-hit'),
    ambient: $('#ambient'),
    wavefront: $('#wavefront'),
    caption: $('#caption'),
    captionState: $('#caption-state'),
    captionText: $('#caption-text'),
    sheet: $('#sheet'),
    sheetBody: $('#sheet-body'),
    chips: $('#chips'),
    composer: $('#composer'),
    input: $('#prompt'),
    mic: $('#mic-btn'),
    send: $('#send-btn'),
    hint: $('#hint'),
    tools: $('#tools'),
    bgSwitch: $('#bg-switch'),
    soundToggle: $('#sound-toggle'),
    micToggle: $('#mic-toggle'),
    status: $('#status')
  };

  function setCaption(status, text) {
    el.captionState.textContent = status;
    el.captionText.textContent = text || '';
    el.caption.classList.toggle('is-visible', !!status);
  }

  function setPhase(p) {
    state.phase = p;
    doc.body.dataset.phase = p;
  }

  function openSheet(scene) {
    el.sheetBody.innerHTML = scene.card ? buildCard(scene.card) : '<div class="card card-text">' + scene.answer + '</div>';
    el.sheet.classList.add('is-open');
    el.sheet.setAttribute('aria-hidden', 'false');
    sp.sheet.set(1);
    if (scene.card === 'timer') {
      state.timerTotal = 600;
      state.timerUntil = Date.now() + 600000;
      timerRunning = true;
    }
  }

  function closeSheet() {
    el.sheet.classList.remove('is-open');
    el.sheet.setAttribute('aria-hidden', 'true');
    sp.sheet.set(0);
    timerRunning = false;
  }

  /* ───────────────────────── 计时器卡片 ───────────────────────── */

  let timerRunning = false;
  let timerPaused = false;
  let timerPausedLeft = 0;

  function updateTimer() {
    const clock = doc.getElementById('timer-clock');
    const arc = doc.getElementById('timer-arc');
    if (!clock || !arc) return;
    let left = timerPaused ? timerPausedLeft : Math.max(0, Math.round((state.timerUntil - Date.now()) / 1000));
    const m = Math.floor(left / 60), s = left % 60;
    clock.textContent = m + ':' + (s < 10 ? '0' : '') + s;
    const frac = left / state.timerTotal;
    const len = 2 * Math.PI * 52;
    arc.style.strokeDasharray = len.toFixed(1);
    arc.style.strokeDashoffset = (len * (1 - frac)).toFixed(1);
    if (left <= 0 && timerRunning) {
      timerRunning = false;
      clock.textContent = '00:00';
    }
  }

  el.sheetBody.addEventListener('click', function (e) {
    const btn = e.target.closest('[data-timer]');
    if (!btn) return;
    const action = btn.dataset.timer;
    if (action === 'pause') {
      timerPaused = !timerPaused;
      if (timerPaused) timerPausedLeft = Math.max(0, Math.round((state.timerUntil - Date.now()) / 1000));
      btn.textContent = timerPaused ? '继续' : '暂停';
    } else if (action === 'reset') {
      timerPaused = false;
      state.timerUntil = Date.now() + state.timerTotal * 1000;
      timerRunning = true;
    } else if (action === 'stop') {
      timerRunning = false;
      timerPaused = false;
      state.timerUntil = Date.now();
    }
  });

  /* ───────────────────────── 快捷指令 ───────────────────────── */

  el.chips.innerHTML = SCENES.map(function (s) {
    return '<button type="button" class="chip" data-scene="' + s.id + '">' + s.chip + '</button>';
  }).join('');

  el.chips.addEventListener('click', function (e) {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    const scene = SCENES.filter(function (s) { return s.id === chip.dataset.scene; })[0];
    if (scene) start(scene);
  });

  /* ───────────────────────── 启动 / 收起 ───────────────────────── */

  function start(scene) {
    state.scene = scene || SCENES[0];
    state.typeTarget = '';
    state.typeT = 0;
    state.transcriptDone = false;
    state.answerDone = false;
    state.clock = 0;
    state.wobbleDecay = 1;
    closeSheet();
    setPhase('wake');
    sp.dropAmt.set(1); sp.dropScale.set(1); sp.dropY.set(0); sp.neck.set(1); sp.glow.set(1);
    sp.island.set(1);
    el.wavefront.classList.remove('is-run');
    void el.wavefront.offsetWidth;
    el.wavefront.classList.add('is-run');
    setCaption('正在聆听', '');
  }

  function dismiss() {
    if (state.phase === 'idle') return;
    setPhase('idle');
    sp.dropAmt.set(0); sp.neck.set(0); sp.glow.set(0); sp.island.set(0);
    sp.dropScale.set(0.28); sp.dropY.set(-1);
    voice.stopSpeaking();
    voice.stopSim();
    closeSheet();
    setCaption('', '');
    el.wavefront.classList.remove('is-run');
    state.scene = null;
  }

  function toggle() {
    if (state.phase === 'idle') start(state.scene || SCENES[0]);
    else dismiss();
  }

  /* ───────────────────────── 状态机 ───────────────────────── */

  function step(dt) {
    const p = state.phase;
    state.clock += dt * 1000;

    if (p === 'wake') {
      if (state.clock > 760) {
        setPhase('listen');
        state.clock = 0;
        state.transcriptDone = false;
        sp.neck.set(0);
        voice.startSim();
      }
    } else if (p === 'listen') {
      /* 逐字显示"听到"的话 */
      if (!state.transcriptDone && state.scene) {
        const t = state.scene.transcript;
        state.typeTarget = t;
        state.typeT += dt * 26;
        const n = Math.min(t.length, Math.floor(state.typeT));
        setCaption('正在聆听', t.slice(0, n));
        if (n >= t.length) state.transcriptDone = true;
      }
      if (state.transcriptDone && state.clock > 2200) {
        setPhase('think');
        state.clock = 0;
        voice.stopSim();
        setCaption('思考中', '');
      }
    } else if (p === 'think') {
      if (state.clock > (state.scene ? state.scene.thinking : 900)) {
        setPhase('speak');
        state.clock = 0;
        state.typeT = 0;
        if (state.scene) {
          voice.speak(state.scene.speech, function () { /* 朗读结束 */ });
        }
      }
    } else if (p === 'speak') {
      if (state.scene) {
        state.typeT += dt * 42;
        const t = state.scene.answer;
        const n = Math.min(t.length, Math.floor(state.typeT));
        setCaption('Siri', t.slice(0, n));
        if (!state.answerDone && n >= t.length) {
          state.answerDone = true;
          openSheet(state.scene);
        }
      }
      if (state.answerDone && state.clock > 4200) {
        setPhase('done');
        state.clock = 0;
        setCaption('Siri', state.scene ? state.scene.answer : '');
      }
    } else if (p === 'done') {
      voice.startSim();
    }

    /* 弹簧推进 */
    const springs = ['dropAmt', 'dropScale', 'dropY', 'neck', 'glow', 'island', 'sheet', 'wave'];
    springs.forEach(function (k) { sp[k].step(dt); });

    /* 晃动衰减 */
    state.wobbleDecay = Math.max(0, state.wobbleDecay - dt * 0.55);
  }

  /* ───────────────────────── 主循环 ───────────────────────── */

  let last = performance.now();
  const perf = { prev: performance.now() };

  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;

    /* 自适应画质：连续偏慢就降档，连续流畅就升档 */
    quality.avg = quality.avg * 0.92 + (now - perf.prev) * 0.08;
    perf.prev = now;
    if(quality.avg > 26 && quality.level > 0 && now - quality.since > 1500){
      quality.level--; quality.since = now;
      quality.dpr = QUALITY[quality.level].dpr; quality.spec = QUALITY[quality.level].spec; dpr = quality.dpr;
    } else if(quality.avg < 13 && quality.level < 2 && now - quality.since > 2500){
      quality.level++; quality.since = now;
      quality.dpr = QUALITY[quality.level].dpr; quality.spec = QUALITY[quality.level].spec; dpr = quality.dpr;
    }

    step(dt);
    updateTimer();

    if (!renderer) {
      requestAnimationFrame(frame);
      return;
    }

    const L = Layout.compute();
    const canvasW = Math.min(window.innerWidth, Math.max(L.dropRx * 3.4, 320));
    const canvasH = L.dropBottom + 70;
    const canvasLeft = (window.innerWidth - canvasW) / 2;
    const canvasTop = 0;
    renderer.setViewport(canvasLeft, canvasTop, canvasW, canvasH, dpr);

    const toLocal = function (cssX, cssY) {
      return [(cssX - canvasLeft) * dpr, (cssY - canvasTop) * dpr];
    };

    const islandW = L.islandW * (1 + 0.16 * sp.island.value);
    const islandH = L.islandH * (1 + 0.22 * sp.island.value);
    const ic = toLocal(L.cx, L.islandCy);
    const dropCx = L.cx;
    const dropCy = L.dropCy + sp.dropY.value * L.dropR * 0.62;
    const dc = toLocal(dropCx, dropCy);
    const rx = L.dropRx * sp.dropScale.value;
    const ry = L.dropRy * sp.dropScale.value;
    const neckTop = toLocal(L.cx, L.islandBottom - 3)[1];

    const voiceLevel = voice.level;
    const speaking = voice.speaking ? 1 : 0;
    const wave = Math.max(voiceLevel, speaking * 0.55);

    renderer.render({
      time: now / 1000,
      island: [ic[0], ic[1], islandW * dpr / 2, islandH * dpr / 2],
      islandR: (islandH / 2) * dpr,
      drop: [dc[0], dc[1], rx * dpr, ry * dpr],
      dropAmt: Math.max(0, Math.min(1, sp.dropAmt.value)),
      neckR: Math.max(0, sp.neck.value) * L.dropR * 0.26 * dpr * Math.max(0, sp.dropAmt.value),
      neckTop: neckTop,
      wobble: state.wobbleDecay * (0.5 + 0.5 * wave),
      voice: voiceLevel,
      speak: speaking,
      thickness: L.dropR * 0.52 * dpr,
      bezel: L.dropR * 0.98 * dpr,
      ior: 1.50,
      disp: 0.075,
      specN: quality.spec,
      active: sp.dropAmt.value
    });

    /* DOM 同步 */
    el.ambient.style.opacity = String(Math.max(0, Math.min(1, sp.glow.value * 0.9)));
    el.sheet.style.transform = 'translate3d(0,' + ((1 - sp.sheet.value) * 26) + 'px,0)';
    el.sheet.style.opacity = String(Math.max(0, Math.min(1, sp.sheet.value)));
    el.ui.dataset.voice = voiceLevel > 0.06 ? 'on' : 'off';
    el.ui.style.setProperty('--voice', voiceLevel.toFixed(3));
    el.ui.style.setProperty('--glow', sp.glow.value.toFixed(3));

    requestAnimationFrame(frame);
  }

  /* ───────────────────────── 交互 ───────────────────────── */

  el.islandHit.addEventListener('click', function () {
    if (state.phase === 'idle') start(state.scene || SCENES[0]);
    else if (state.phase === 'done') dismiss();
  });

  el.mic.addEventListener('click', function () {
    if (state.phase === 'idle') {
      start(state.scene || SCENES[0]);
      if (voice.micState !== 'on') voice.enableMic();
    } else if (state.phase === 'listen' || state.phase === 'think') {
      /* 打断 */
      dismiss();
    } else {
      dismiss();
      setTimeout(function () { start(state.scene || SCENES[0]); }, 260);
    }
  });

  el.send.addEventListener('click', function () {
    const text = el.input.value.trim();
    if (!text) return;
    const scene = matchScene(text);
    el.input.value = '';
    if (scene) start(scene);
    else {
      setCaption('Siri', '这是界面演示，没有接模型。试试「天气」「计时器」「行程」或「笑话」。');
      setPhase('done');
      sp.dropAmt.set(1); sp.dropScale.set(1); sp.dropY.set(0); sp.neck.set(0);
      sp.glow.set(1); sp.island.set(1);
      openSheet({ card: null, answer: '界面演示模式：语音识别与模型都在本地之外被裁掉了，视觉与交互是真的。' });
    }
  });

  el.input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); el.send.click(); }
  });

  doc.addEventListener('keydown', function (e) {
    if (e.target === el.input) return;
    if (e.code === 'Space') { e.preventDefault(); toggle(); }
    else if (e.key === 'Escape') { e.preventDefault(); dismiss(); }
  });

  el.bgSwitch.addEventListener('click', function () {
    const list = window.SiriGlassRenderer.WALLPAPERS;
    const i = (list.indexOf(wallpaperStyle) + 1) % list.length;
    wallpaperStyle = list[i];
    wallpaperCustom = null;
    paintWallpaper();
    el.bgSwitch.title = '壁纸 · ' + (i + 1) + ' / ' + list.length;
    el.bgSwitch.setAttribute('aria-label', '切换壁纸（当前 ' + (i + 1) + ' / ' + list.length + '）');
  });

  el.soundToggle.addEventListener('click', function () {
    const on = el.soundToggle.getAttribute('aria-pressed') !== 'true';
    el.soundToggle.setAttribute('aria-pressed', String(on));
    if (!on) voice.stopSpeaking();
  });

  el.micToggle.addEventListener('click', function () {
    const on = el.micToggle.getAttribute('aria-pressed') !== 'true';
    el.micToggle.setAttribute('aria-pressed', String(on));
    if (on) voice.enableMic(); else voice.stopSim();
  });

  /* ───────────────────────── 尺寸变化 ───────────────────────── */

  function onResize() {
    paintWallpaper();
    const L = Layout.compute();
    el.islandHit.style.width = L.islandW + 'px';
    el.islandHit.style.height = (L.islandH + 14) + 'px';
    el.islandHit.style.top = (L.islandTop - 7) + 'px';
    doc.documentElement.style.setProperty('--drop-bottom', L.dropBottom + 'px');
    doc.documentElement.style.setProperty('--island-y', L.islandCy + 'px');
  }

  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onResize);

  /* ───────────────────────── 启动 ───────────────────────── */

  paintWallpaper();
  onResize();
  if (rendererError) {
    el.status.textContent = rendererError;
    el.status.classList.add('is-error');
  }
  requestAnimationFrame(frame);
})();
