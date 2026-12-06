/* Siri Glass · 参数版面板
 *
 * 复用复刻版的渲染器（../../scripts/app.js），只外挂一块可拖的材质面板。
 * 参数写进 URL，便于把一组材质直接分享出去。
 */

(function () {
  'use strict';

  const app = window.SiriGlassApp;
  const panel = document.getElementById('params-panel');
  const body = document.getElementById('params-body');
  const status = document.getElementById('params-status');
  if (!app || !panel || !body) return;

  const RAD = 180 / Math.PI;

  const SPEC = [
    { key: 'exposure', label: '通透度', min: 0, max: 1, step: 0.01, fmt: v => v.toFixed(2) },
    { key: 'lensing', label: '折射强度', min: 0, max: 2, step: 0.01, fmt: v => v.toFixed(2) },
    { key: 'ior', label: '折射率', min: 1, max: 2.2, step: 0.01, fmt: v => v.toFixed(3) },
    { key: 'disp', label: '色散', min: 0, max: 0.2, step: 0.001, fmt: v => v.toFixed(3) },
    { key: 'thickness', label: '穹顶厚度', min: 0.2, max: 1.4, step: 0.01, fmt: v => v.toFixed(2) },
    { key: 'squircle', label: '圆角指数', min: 2, max: 4, step: 0.01, fmt: v => v.toFixed(2) },
    { key: 'splitRatio', label: '黑顶高度', min: 0, max: 0.8, step: 0.01, fmt: v => v.toFixed(2) },
    { key: 'waveThick', label: '波纹粗细', min: 0.3, max: 2, step: 0.01, fmt: v => v.toFixed(2) },
    { key: 'waveAmp', label: '波纹幅度', min: 0.2, max: 2, step: 0.01, fmt: v => v.toFixed(2) },
    { key: 'shadow', label: '阴影强度', min: 0, max: 2, step: 0.01, fmt: v => v.toFixed(2) },
    { key: 'dim', label: '背景压暗', min: 0, max: 0.8, step: 0.01, fmt: v => v.toFixed(2) },
    { key: 'light', label: '光位', min: 0, max: 6.2832, step: 0.01, fmt: v => Math.round(v * RAD) + '°' },
    { key: 'specN', label: '光谱采样', min: 0, max: 13, step: 1, fmt: v => (v === 0 ? '自动' : String(v)) }
  ];

  const rows = new Map();

  function makeRow(spec) {
    const row = document.createElement('div');
    row.className = 'params-row';

    const label = document.createElement('label');
    label.setAttribute('for', 'param-' + spec.key);
    label.textContent = spec.label;

    const out = document.createElement('output');
    out.setAttribute('for', 'param-' + spec.key);

    const input = document.createElement('input');
    input.type = 'range';
    input.id = 'param-' + spec.key;
    input.min = String(spec.min);
    input.max = String(spec.max);
    input.step = String(spec.step);

    row.appendChild(label);
    row.appendChild(out);
    row.appendChild(input);
    body.appendChild(row);

    const sync = value => {
      input.value = String(value);
      out.textContent = spec.fmt ? spec.fmt(value) : String(value);
    };
    input.addEventListener('input', () => {
      const value = Number(input.value);
      app.setParam(spec.key, value);
      out.textContent = spec.fmt ? spec.fmt(value) : String(value);
    });

    rows.set(spec.key, { spec: spec, input: input, sync: sync });
    return rows.get(spec.key);
  }

  /* 自动巡光开关 */
  function makeSwitch(labelText, key, onChange) {
    const wrap = document.createElement('div');
    wrap.className = 'params-switch';
    const name = document.createElement('span');
    name.textContent = labelText;
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = !!app.params[key];
    input.addEventListener('change', () => {
      app.setParam(key, input.checked ? 1 : 0);
      if (onChange) onChange(input.checked);
    });
    label.appendChild(input);
    label.appendChild(document.createTextNode('开启'));
    wrap.appendChild(name);
    wrap.appendChild(label);
    body.appendChild(wrap);
    return { input: input };
  }

  SPEC.forEach(makeRow);
  makeSwitch('高光自动巡游', 'drift');

  function refresh() {
    SPEC.forEach(spec => {
      const row = rows.get(spec.key);
      if (row) row.sync(app.params[spec.key]);
    });
  }
  refresh();

  /* URL 参数：一组材质可以直接分享 */
  function readUrl() {
    const raw = new URLSearchParams(location.search);
    const patch = {};
    SPEC.forEach(spec => {
      if (!raw.has(spec.key)) return;
      const value = Number(raw.get(spec.key));
      if (!isFinite(value)) return;
      patch[spec.key] = Math.max(spec.min, Math.min(spec.max, value));
    });
    if (raw.has('drift')) patch.drift = raw.get('drift') === '1' ? 1 : 0;
    if (Object.keys(patch).length) app.setParams(patch);
    refresh();
  }
  readUrl();

  function buildUrl() {
    const q = new URLSearchParams();
    SPEC.forEach(spec => {
      if (Math.abs(app.params[spec.key] - app.defaults[spec.key]) > 1e-9) {
        q.set(spec.key, String(app.params[spec.key]));
      }
    });
    if (app.params.drift !== app.defaults.drift) q.set('drift', app.params.drift ? '1' : '0');
    const url = new URL(location.href);
    url.search = q.toString();
    return url.toString();
  }

  function say(text) {
    if (status) status.textContent = text;
  }

  panel.addEventListener('click', async event => {
    const button = event.target.closest('[data-params-action]');
    if (!button) return;
    const action = button.dataset.paramsAction;
    if (action === 'reset') {
      app.setParams(app.defaults);
      refresh();
      say('已恢复官方口径的默认材质');
    } else if (action === 'copy') {
      const url = buildUrl();
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(url);
        } else {
          const field = document.createElement('textarea');
          field.value = url;
          document.body.appendChild(field);
          field.select();
          if (!document.execCommand('copy')) throw new Error('copy failed');
          field.remove();
        }
        say('参数链接已复制');
      } catch (_) {
        say('自动复制不可用：' + url);
      }
    } else if (action === 'toggle') {
      const collapsed = panel.classList.toggle('is-collapsed');
      button.textContent = collapsed ? '展开' : '收起';
      button.setAttribute('aria-expanded', String(!collapsed));
    }
  });

  const hint = document.getElementById('hint');
  if (hint) hint.textContent = '轻点灵动岛 · 右侧拖滑块调材质';
})();
