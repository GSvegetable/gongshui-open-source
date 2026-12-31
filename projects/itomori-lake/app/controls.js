/* 糸守湖 v4 — 相机操作
 *
 * 拖拽 = 转动视角（上下左右）
 * WASD / 方向键 = 在视点附近的一小片区域里平移
 * Q / E = 升降，Shift = 加速，滚轮 / 双指 = 变焦
 * 位置被夹在初始机位周围 moveRadius 米之内，不会飞出场景。
 */
import * as THREE from 'three';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function createRig({ camera, dom, home, sampleHeight, moveRadius = 170, onChange }) {
  const pos = new THREE.Vector3(home.x, home.y, home.z);
  const homePos = new THREE.Vector3(home.x, home.y, home.z);
  let yaw = home.yaw;
  let pitch = home.pitch;
  let lift = 0;
  let fov = home.fov;
  let touched = false;
  let resetAnim = null;

  const keys = new Set();
  const pointers = new Map();
  let lookPointer = null;
  let lastX = 0, lastY = 0;
  let pinchStart = 0, pinchFov = fov;
  let panStart = null;

  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const flat = new THREE.Vector3();

  const mark = () => { touched = true; if (onChange) onChange(); };

  function groundAt(x, z) {
    const h = sampleHeight(x, -z);
    return h === null ? home.groundY : h;
  }

  function applyOrientation() {
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    forward.set(Math.sin(yaw) * cp, sp, -Math.cos(yaw) * cp);
    camera.position.copy(pos);
    camera.up.set(0, 1, 0);
    camera.lookAt(pos.x + forward.x, pos.y + forward.y, pos.z + forward.z);
    if (Math.abs(camera.fov - fov) > 0.001) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  }

  /* ------------------------------------------------------------ pointer */
  dom.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    dom.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 1) {
      lookPointer = event.pointerId;
      lastX = event.clientX;
      lastY = event.clientY;
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinchStart = Math.hypot(a.x - b.x, a.y - b.y);
      pinchFov = fov;
      panStart = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    }
  });

  dom.addEventListener('pointermove', event => {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pointers.size === 1 && lookPointer === event.pointerId) {
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      lastX = event.clientX;
      lastY = event.clientY;
      const sens = 0.0030;
      yaw += dx * sens;
      pitch = clamp(pitch - dy * sens, -0.52, 0.58);
      mark();
      return;
    }

    if (pointers.size === 2 && panStart) {
      const [a, b] = [...pointers.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchStart > 4) {
        fov = clamp(pinchFov * (pinchStart / Math.max(1, dist)), 20, 70);
      }
      const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
      const dx = cx - panStart.x, dy = cy - panStart.y;
      panStart = { x: cx, y: cy };
      panBy(dx, dy);
      mark();
    }
  });

  const dropPointer = event => {
    pointers.delete(event.pointerId);
    if (lookPointer === event.pointerId) lookPointer = null;
    if (pointers.size < 2) { panStart = null; pinchStart = 0; }
    if (pointers.size === 1) {
      const only = [...pointers.values()][0];
      lookPointer = only ? [...pointers.keys()][0] : null;
      if (only) { lastX = only.x; lastY = only.y; }
    }
  };
  dom.addEventListener('pointerup', dropPointer);
  dom.addEventListener('pointercancel', dropPointer);
  dom.addEventListener('contextmenu', event => event.preventDefault());

  /* 双指平移：把画面往哪边拖，相机就往反方向走 */
  function panBy(dx, dy) {
    const dist = camera.position.distanceTo(pos);
    const scale = 2 * Math.tan(fov * Math.PI / 360) * dist / Math.max(1, dom.clientHeight);
    flat.set(Math.sin(yaw), 0, -Math.cos(yaw));
    right.set(Math.cos(yaw), 0, Math.sin(yaw));
    pos.addScaledVector(right, -dx * scale);
    pos.addScaledVector(flat, dy * scale);
    clampToHome();
  }

  /* ------------------------------------------------------------- wheel */
  dom.addEventListener('wheel', event => {
    event.preventDefault();
    fov = clamp(fov + event.deltaY * 0.035, 20, 70);
    mark();
  }, { passive: false });

  /* ----------------------------------------------------------- keyboard */
  const onKeyDown = event => {
    const k = event.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'q', 'e', 'shift', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
      keys.add(k);
      if (k !== 'shift') mark();
      event.preventDefault();
    }
  };
  const onKeyUp = event => { keys.delete(event.key.toLowerCase()); };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', () => keys.clear());

  /* --------------------------------------------------------------- move */
  function clampToHome() {
    const dx = pos.x - homePos.x, dz = pos.z - homePos.z;
    const d = Math.hypot(dx, dz);
    if (d > moveRadius) {
      pos.x = homePos.x + dx / d * moveRadius;
      pos.z = homePos.z + dz / d * moveRadius;
    }
  }

  function update(dt) {
    if (resetAnim) {
      const t = clamp((performance.now() - resetAnim.t0) / resetAnim.dur, 0, 1);
      const e = easeInOut(t);
      pos.lerpVectors(resetAnim.from, homePos, e);
      yaw = resetAnim.yaw0 + (home.yaw - resetAnim.yaw0) * e;
      pitch = resetAnim.pitch0 + (home.pitch - resetAnim.pitch0) * e;
      fov = resetAnim.fov0 + (home.fov - resetAnim.fov0) * e;
      if (t >= 1) resetAnim = null;
      pos.y = groundAt(pos.x, pos.z) + home.up + lift;
      applyOrientation();
      return;
    }

    const fast = keys.has('shift');
    const speed = (fast ? 42 : 13) * dt;
    let mx = 0, mz = 0;
    flat.set(Math.sin(yaw), 0, -Math.cos(yaw));
    right.set(Math.cos(yaw), 0, Math.sin(yaw));
    if (keys.has('w') || keys.has('arrowup')) { mx += flat.x * speed; mz += flat.z * speed; }
    if (keys.has('s') || keys.has('arrowdown')) { mx -= flat.x * speed; mz -= flat.z * speed; }
    if (keys.has('d') || keys.has('arrowright')) { mx += right.x * speed; mz += right.z * speed; }
    if (keys.has('a') || keys.has('arrowleft')) { mx -= right.x * speed; mz -= right.z * speed; }
    if (mx || mz) {
      pos.x += mx;
      pos.z += mz;
      clampToHome();
    }
    let dLift = 0;
    if (keys.has('e')) dLift += speed * 0.6;
    if (keys.has('q')) dLift -= speed * 0.6;
    if (dLift) {
      lift = clamp(lift + dLift, 0, 90);
      mark();
    }
    pos.y = groundAt(pos.x, pos.z) + home.up + lift;
    applyOrientation();
  }

  function reset() {
    resetAnim = {
      t0: performance.now(), dur: 720,
      from: pos.clone(), yaw0: yaw, pitch0: pitch, fov0: fov,
    };
    lift = 0;
    touched = false;
    if (onChange) onChange();
  }

  applyOrientation();

  return {
    update,
    reset,
    get position() { return pos; },
    get yaw() { return yaw; },
    get pitch() { return pitch; },
    get fov() { return fov; },
    get touched() { return touched; },
    home: homePos.clone(),
  };
}
