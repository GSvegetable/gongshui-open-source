/* 冷焰 · fx.js — 三维粒子：冷蓝火星 / 冷焰（WebGL 点精灵，加色混合） + 烟与灰片（Canvas 2D 叠加层） */
window.CF = window.CF || {};
(function (CF) {
  'use strict';
  var U = CF.U;

  function smoothSprite(size, stops) {
    var c = document.createElement('canvas'); c.width = c.height = size;
    var x = c.getContext('2d');
    var g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    for (var i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
    x.fillStyle = g; x.fillRect(0, 0, size, size);
    return c;
  }

  function FX(gl) {
    this.gl = gl;
    /* ---- 发光粒子池（火星、冷焰共用） ---- */
    var M = this.MAX = 6400;
    this.n = 0;
    this.px = new Float32Array(M); this.py = new Float32Array(M); this.pz = new Float32Array(M);
    this.vx = new Float32Array(M); this.vy = new Float32Array(M); this.vz = new Float32Array(M);
    this.life = new Float32Array(M); this.mlife = new Float32Array(M);
    this.size = new Float32Array(M); this.a0 = new Float32Array(M);
    this.cr = new Float32Array(M); this.cg = new Float32Array(M); this.cb = new Float32Array(M);
    this.buoy = new Float32Array(M); this.drag = new Float32Array(M); this.turb = new Float32Array(M);
    this.seed = new Float32Array(M);
    this.buf = new Float32Array(M * 8);
    this.gbuf = gl.createBuffer();

    /* ---- 烟（2D） ---- */
    var S = this.sMax = 170;
    this.sn = 0;
    this.sx = new Float32Array(S); this.sy = new Float32Array(S);
    this.svx = new Float32Array(S); this.svy = new Float32Array(S);
    this.slife = new Float32Array(S); this.smlife = new Float32Array(S);
    this.sr = new Float32Array(S); this.sa = new Float32Array(S);
    this.srot = new Float32Array(S); this.srotv = new Float32Array(S); this.sseed = new Float32Array(S);
    this.spr = smoothSprite(128, [[0, 'rgba(58,84,128,0.55)'], [0.45, 'rgba(38,58,96,0.28)'], [1, 'rgba(16,24,44,0)']]);

    /* ---- 灰片（2D） ---- */
    var F = this.fMax = 240;
    this.fn = 0;
    this.fx = new Float32Array(F); this.fy = new Float32Array(F);
    this.fvx = new Float32Array(F); this.fvy = new Float32Array(F);
    this.flife = new Float32Array(F); this.fmlife = new Float32Array(F);
    this.fsize = new Float32Array(F); this.frot = new Float32Array(F); this.frotv = new Float32Array(F);
    this.fa = new Float32Array(F);
  }

  FX.prototype.clear = function () { this.n = 0; this.sn = 0; this.fn = 0; };

  /* 发射一枚发光粒子
     o = { x,y,z, vx,vy,vz, life, size, r,g,b, a, buoy, drag, turb } */
  FX.prototype.spawn = function (o) {
    if (this.n >= this.MAX) return;
    var i = this.n++;
    this.px[i] = o.x; this.py[i] = o.y; this.pz[i] = o.z;
    this.vx[i] = o.vx || 0; this.vy[i] = o.vy || 0; this.vz[i] = o.vz || 0;
    this.life[i] = this.mlife[i] = o.life;
    this.size[i] = o.size; this.a0[i] = o.a == null ? 1 : o.a;
    this.cr[i] = o.r; this.cg[i] = o.g; this.cb[i] = o.b;
    this.buoy[i] = o.buoy == null ? 0.22 : o.buoy;
    this.drag[i] = o.drag == null ? 0.8 : o.drag;
    this.turb[i] = o.turb == null ? 1 : o.turb;
    this.seed[i] = Math.random();
  };
  FX.prototype._remove = function (i) {
    var j = --this.n;
    if (i === j) return;
    this.px[i] = this.px[j]; this.py[i] = this.py[j]; this.pz[i] = this.pz[j];
    this.vx[i] = this.vx[j]; this.vy[i] = this.vy[j]; this.vz[i] = this.vz[j];
    this.life[i] = this.life[j]; this.mlife[i] = this.mlife[j];
    this.size[i] = this.size[j]; this.a0[i] = this.a0[j];
    this.cr[i] = this.cr[j]; this.cg[i] = this.cg[j]; this.cb[i] = this.cb[j];
    this.buoy[i] = this.buoy[j]; this.drag[i] = this.drag[j]; this.turb[i] = this.turb[j];
    this.seed[i] = this.seed[j];
  };

  /* 烟团（屏幕空间） */
  FX.prototype.spawnSmoke = function (x, y, r, life, a, vx, vy) {
    if (this.sn >= this.sMax) return;
    var i = this.sn++;
    this.sx[i] = x; this.sy[i] = y; this.svx[i] = vx || 0; this.svy[i] = vy || -14;
    this.slife[i] = this.smlife[i] = life; this.sr[i] = r; this.sa[i] = a;
    this.srot[i] = Math.random() * 6.283; this.srotv[i] = (Math.random() - 0.5) * 0.6;
    this.sseed[i] = Math.random();
  };
  /* 灰片（屏幕空间） */
  FX.prototype.spawnFleck = function (x, y, vx, vy, size, life, rot, rotv) {
    if (this.fn >= this.fMax) return;
    var i = this.fn++;
    this.fx[i] = x; this.fy[i] = y; this.fvx[i] = vx; this.fvy[i] = vy;
    this.flife[i] = this.fmlife[i] = life; this.fsize[i] = size;
    this.frot[i] = rot; this.frotv[i] = rotv; this.fa[i] = 0.55 + Math.random() * 0.35;
  };

  /* 输入：dt、时间、相机（proj/viewProj/eye/W/H）、指针（屏幕坐标 + 屏幕速度） */
  FX.prototype.step = function (dt, time, cam, pointer) {
    var i, t = time;
    var push = pointer && pointer.has && (pointer.vx * pointer.vx + pointer.vy * pointer.vy > 9);
    var pr = 150 * cam.S, pr2 = pr * pr;
    if (push) {
      /* 指针所在深度上的近似世界坐标：用它把屏幕方向的速度换算成世界速度 */
      var wpp = 2 * cam.tanHalf * 4.4 / cam.H;     /* 花所在深度处，每像素多少世界单位 */
      var pwx = (pointer.x - cam.W * 0.5) * wpp;
      var pwy = (cam.H * 0.5 - pointer.y) * wpp + 0.45;
      var pvx = pointer.vx * wpp, pvy = -pointer.vy * wpp;
    }
    for (i = this.n - 1; i >= 0; i--) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this._remove(i); continue; }
      var x = this.px[i], y = this.py[i], z = this.pz[i];
      var s = this.seed[i], tb = this.turb[i];
      /* 上升：浮力 + 三组正弦拼出的缓慢涡流 */
      this.vy[i] += this.buoy[i] * dt;
      this.vx[i] += (Math.sin(y * 6.5 + t * 1.25 + s * 6.283) * 0.20 + Math.sin(z * 4.2 - t * 0.8 + s * 3.1) * 0.12) * tb * dt;
      this.vy[i] += Math.sin(x * 7.0 + t * 1.1 + s * 4.0) * 0.09 * tb * dt;
      this.vz[i] += Math.cos(y * 5.5 + t * 0.95 + s * 5.0) * 0.20 * tb * dt;
      var d = Math.exp(-this.drag[i] * dt);
      this.vx[i] *= d; this.vy[i] *= d; this.vz[i] *= d;
      if (push) {
        var ddx = x - pwx, ddy = y - pwy;
        var d2 = ddx * ddx + ddy * ddy;
        if (d2 < pr2 * 0.0005) { /* never */ }
        if (d2 < (pr * wpp * 0.42) * (pr * wpp * 0.42)) {
          var dd = Math.sqrt(d2) + 1e-4, ff = 1 - dd / (pr * wpp * 0.42);
          this.vx[i] += (pvx * 0.9 + ddx / dd * 0.55) * ff * dt * 6.0;
          this.vy[i] += (pvy * 0.9 + ddy / dd * 0.55) * ff * dt * 6.0;
        }
      }
      this.px[i] += this.vx[i] * dt; this.py[i] += this.vy[i] * dt; this.pz[i] += this.vz[i] * dt;
    }

    /* ---- 烟 ---- */
    for (i = this.sn - 1; i >= 0; i--) {
      this.slife[i] -= dt;
      if (this.slife[i] <= 0) { var j = --this.sn; if (i !== j) { this.sx[i] = this.sx[j]; this.sy[i] = this.sy[j]; this.svx[i] = this.svx[j]; this.svy[i] = this.svy[j]; this.slife[i] = this.slife[j]; this.smlife[i] = this.smlife[j]; this.sr[i] = this.sr[j]; this.sa[i] = this.sa[j]; this.srot[i] = this.srot[j]; this.srotv[i] = this.srotv[j]; this.sseed[i] = this.sseed[j]; } continue; }
      this.svx[i] += Math.sin(t * 0.8 + this.sseed[i] * 9.0) * 5 * dt;
      this.sx[i] += this.svx[i] * dt; this.sy[i] += this.svy[i] * dt;
      this.srot[i] += this.srotv[i] * dt;
    }
    /* ---- 灰片 ---- */
    for (i = this.fn - 1; i >= 0; i--) {
      this.flife[i] -= dt;
      if (this.flife[i] <= 0) { var k2 = --this.fn; if (i !== k2) { this.fx[i] = this.fx[k2]; this.fy[i] = this.fy[k2]; this.fvx[i] = this.fvx[k2]; this.fvy[i] = this.fvy[k2]; this.flife[i] = this.flife[k2]; this.fmlife[i] = this.fmlife[k2]; this.fsize[i] = this.fsize[k2]; this.frot[i] = this.frot[k2]; this.frotv[i] = this.frotv[k2]; this.fa[i] = this.fa[k2]; } continue; }
      this.fvx[i] += Math.sin(t * 1.7 + i * 1.3) * 16 * dt;
      this.fvy[i] += 26 * dt;            /* 灰片被热气流往上卷一点，再飘 */
      this.fvx[i] *= Math.exp(-0.8 * dt); this.fvy[i] *= Math.exp(-0.8 * dt);
      this.fx[i] += this.fvx[i] * dt; this.fy[i] += this.fvy[i] * dt;
      this.frot[i] += this.frotv[i] * dt;
    }
  };

  /* 画发光粒子：加色混合、深度测试开（被花瓣挡住）、不写深度 */
  FX.prototype.drawPoints = function (pr, cam) {
    var gl = this.gl, n = this.n;
    if (!n) return;
    var b = this.buf;
    for (var i = 0; i < n; i++) {
      var f = this.life[i] / this.mlife[i];
      var fade = Math.min(1, f * 2.4) * (0.35 + 0.65 * f);      /* 出生即亮、尾巴缓灭 */
      var sz = this.size[i] * (0.55 + 0.45 * f);
      var o = i * 8;
      b[o] = this.px[i]; b[o + 1] = this.py[i]; b[o + 2] = this.pz[i];
      b[o + 3] = this.cr[i]; b[o + 4] = this.cg[i]; b[o + 5] = this.cb[i];
      b[o + 6] = this.a0[i] * fade; b[o + 7] = sz;
    }
    gl.useProgram(pr.p);
    gl.uniformMatrix4fv(pr.u.uViewProj, false, cam.viewProj);
    gl.uniformMatrix4fv(pr.u.uViewM, false, cam.viewM);
    gl.uniform1f(pr.u.uScale, cam.pointScale);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.gbuf);
    gl.bufferData(gl.ARRAY_BUFFER, b.subarray(0, n * 8), gl.DYNAMIC_DRAW);
    var st = 32;
    gl.enableVertexAttribArray(pr.aPos); gl.vertexAttribPointer(pr.aPos, 3, gl.FLOAT, false, st, 0);
    gl.enableVertexAttribArray(pr.aCol); gl.vertexAttribPointer(pr.aCol, 4, gl.FLOAT, false, st, 12);
    gl.enableVertexAttribArray(pr.aSize); gl.vertexAttribPointer(pr.aSize, 1, gl.FLOAT, false, st, 28);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(false);
    gl.drawArrays(gl.POINTS, 0, n);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.disableVertexAttribArray(pr.aCol);
    gl.disableVertexAttribArray(pr.aSize);
  };

  /* 2D 叠加层：烟、灰片 */
  FX.prototype.drawCanvas2D = function (ctx, W, H, dpr) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    var i;
    /* 烟 */
    ctx.globalCompositeOperation = 'source-over';
    for (i = 0; i < this.sn; i++) {
      var g = 1 - this.slife[i] / this.smlife[i];
      var a = Math.sin(Math.PI * U.clamp(g, 0, 1)) * this.sa[i];
      var r = this.sr[i] * (0.45 + 1.15 * g);
      ctx.globalAlpha = a;
      ctx.save();
      ctx.translate(this.sx[i], this.sy[i]);
      ctx.rotate(this.srot[i]);
      /* 热烟不是完美圆团：用缓慢变化的椭圆轮廓打破棉球感。 */
      ctx.scale(1.18 + this.sseed[i] * 0.48, 0.72 + this.sseed[i] * 0.30);
      ctx.drawImage(this.spr, -r, -r, r * 2, r * 2);
      ctx.restore();
    }
    /* 灰片 */
    for (i = 0; i < this.fn; i++) {
      var f = this.flife[i] / this.fmlife[i];
      ctx.globalAlpha = this.fa[i] * Math.min(1, f * 3.0);
      ctx.fillStyle = i % 4 === 0 ? '#171d2a' : '#0a0d16';
      ctx.save();
      ctx.translate(this.fx[i], this.fy[i]);
      ctx.rotate(this.frot[i]);
      var s = this.fsize[i], phase = this.frot[i] * 0.37 + i * 1.71, sides = 5 + (i % 2);
      /* 灰片是薄而不规则的碎屑，不再像一排旋转的小矩形。 */
      ctx.beginPath();
      for (var fk = 0; fk < sides; fk++) {
        var fa = fk / sides * Math.PI * 2, fj = 0.72 + 0.28 * Math.sin(fk * 2.17 + phase);
        var fxp = Math.cos(fa) * s * 0.56 * fj, fyp = Math.sin(fa) * s * 0.30 * fj;
        if (fk === 0) ctx.moveTo(fxp, fyp); else ctx.lineTo(fxp, fyp);
      }
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  };

  CF.FX = FX;
})(window.CF);
