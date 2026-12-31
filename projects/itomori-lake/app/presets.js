/* 糸守湖 v4 — 昼夜两套光照预设。
 * 所有数值都是「可插值」的：数字线性插值，颜色在��性空间里插值。
 * 切换黄昏 / 白昼时不重建任何材质，只改 uniform，所以过渡是连续的。 */

export const PRESETS = {
  dusk: {
    sunAz: 272, sunAlt: 1.6, sunInt: 0.55, sunColor: 0xffc9a8,
    ambInt: 0.52, ambSky: 0x3a5f96, ambGround: 0x121a30,
    litFrac: 0.30, windowInt: 2.4, windowColor: 0xffb267, wallTint: 0xb9b4ad,
    exposure: 0.74,
    vignette: 0.46, coolAmt: 0.20, gradeCool: 0x0d162c,
    bloomStrength: 0.40, bloomRadius: 0.42, bloomThreshold: 0.78,
    fogColor: 0x2c4674, fogDensity: 0.000105,
    skyZenith: 0x2a5fb8, skyHorizon: 0xe0913a, skyHorizonCool: 0x557fc0, skyMid: 0x3a72c8,
    skySunColor: 0xffc79a, skySunInt: 4.6, skyHaze: 0.70, skyGround: 0x080a12, skyCloud: 0.92,
    ridgeNear: 0x14203a, ridgeFar: 0x33538a, ridgeWarm: 0.22, aerial: 0.74, ridgeOpacity: 1.0,
    waterDeep: 0x04080f, waterShallow: 0x0b1c30, waterSun: 0xffc27c,
    waterRipple: 0.022, waterSpec: 3.0,
  },
  day: {
    sunAz: 214, sunAlt: 49, sunInt: 3.1, sunColor: 0xfff2e0,
    ambInt: 2.4, ambSky: 0xa8cbee, ambGround: 0x9c8f72,
    litFrac: 0.0, windowInt: 0.0, windowColor: 0x000000, wallTint: 0xd8d2c8,
    exposure: 0.92,
    vignette: 0.34, coolAmt: 0.05, gradeCool: 0x16233d,
    bloomStrength: 0.16, bloomRadius: 0.5, bloomThreshold: 0.92,
    fogColor: 0xbfd4e8, fogDensity: 0.000062,
    skyZenith: 0x1a54b8, skyHorizon: 0xd2e2f0, skyHorizonCool: 0xa8c4e4, skyMid: 0x5e97d6,
    skySunColor: 0xfff4e0, skySunInt: 4.0, skyHaze: 0.50, skyGround: 0x6b6a5e, skyCloud: 0.80,
    ridgeNear: 0x3d4d58, ridgeFar: 0x93b0c8, ridgeWarm: 0.10, aerial: 0.55, ridgeOpacity: 1.0,
    waterDeep: 0x1d3b4a, waterShallow: 0x2f6b6a, waterSun: 0xfff6e6,
    waterRipple: 0.035, waterSpec: 2.0,
  },
};

export const COLOR_KEYS = [
  'sunColor', 'ambSky', 'ambGround', 'windowColor', 'wallTint', 'gradeCool',
  'fogColor', 'skyZenith', 'skyHorizon', 'skyHorizonCool', 'skyMid', 'skySunColor',
  'skyGround', 'ridgeNear', 'ridgeFar', 'waterDeep', 'waterShallow', 'waterSun',
];

export const NUMBER_KEYS = Object.keys(PRESETS.dusk).filter(k => !COLOR_KEYS.includes(k));

export const MODES = ['dusk', 'day'];
