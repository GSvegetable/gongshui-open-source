# Siri Glass

把 iOS 27 的 Siri 气泡搬进浏览器：顶部的灵动岛被轻点一下，撑成**黑顶 + 液态玻璃**的大气泡，中间那束 Siri 波纹随你的声音起伏。

没有模型、没有云端、没有网络请求。麦克风只在本机测音量来驱动波纹，音频不出设备。

## 在线预览

https://gsvegetable.github.io/gongshui-open-source/siri-glass/

## 怎么玩

| 操作 | 结果 |
|---|---|
| 轻点顶部灵动岛 | 展开 / 收起 Siri 气泡 |
| 空格键 | 展开 / 收起 |
| Esc | 收起 |

气泡打开后可以对着麦克风说话，波纹会跟着你的音量变化。

## 两个版本

| 版本 | 路径 | 说明 |
|---|---|---|
| 复刻版 | `index.html` | 参数按 Apple 官方口径锁死的高保真版本，也是站点上的主预览 |
| 参数版 | `versions/params/` | 同一套渲染器外挂一块参数面板，可以现场拖动材质参数做对比 |

两个版本共用 `scripts/glass.js`、`scripts/voice.js`、`scripts/app.js` —— 渲染逻辑只有一份，
复刻版就是把参数固定在官方口径，参数版把它们摊开。参数版会把当前这组材质写进 URL，可以直接分享。

## 它是怎么做出来的

### 形状

灵动岛本身是一个胶囊；展开后是一个 **n = 2.4 的超椭圆**（squircle，逼近 iOS 的连续曲率）。
两个形状的距离场按形变进度线性插值，所以是「同一个东西长大」，而不是换了一张图形。顶部固定锚点，
气泡只往下长。

### 材质

取 Apple Liquid Glass 三种观感里的 **crystal**（iOS 27 Siri 水滴那一档）：无磨砂、无薄纱、
整体穹顶折射、边缘出现倒像与彩虹带、底缘一道强高光。

1. **折射** —— 视线按斯涅尔定律 refract(I, N, 1/n) 折射后投影回壁纸平面。
2. **色散** —— 9 个波长各自折射，按 CIE 1931 色彩匹配函数加权合成，边缘因此出现连续彩虹。
3. **反射** —— Schlick 菲涅尔 + 程序化环境（左上主光、天顶冷光、地面回弹），底缘一道细亮线。
4. **黑顶** —— 气泡上半保持纯黑，下边界是一条微微下凹的软曲线，波纹的光晕会溢进黑区。

### 材质行为（按 Apple 官方口径）

WWDC25 Session 219 对 Liquid Glass 的描述，被拆成四条可以真正实现的规则：

1. **形变不是淡入淡出，而是逐渐调制光线弯曲** —— 气泡撑开的整个过程里，折射强度
   （lensing）随进度连续爬升，材质本身在「长」，而不是被淡入。
2. **尺寸变大 → 阴影更深、折射更明显、散射更柔** —— 三者绑在同一根形变进度上：
   阴影从 0.55 走到 1.0，折射从 0.42 倍走到 1 倍，边缘亮线随穹顶宽度一起变宽。
3. **高光沿轮廓游走** —— 主光是一个缓慢绕圈的方位角（约 12.5 秒一圈），
   高光因此在轮廓上滑行，而不是钉死在一个角度。
4. **触摸时从内部点亮并蔓延** —— 指尖落点向玻璃内部亮起一个高斯光斑，
   半径持续外扩、亮度同时衰减，像光在材质里扩散。

另外按 [HIG · Materials](https://developer.apple.com/design/human-interface-guidelines/materials)：
clear 材质叠在很亮的背景上时加一层 35% 的压暗，边缘才读得出来；折射率取冕牌玻璃的
n_d = 1.52；iOS 27 的「通透 ↔ 着色」滑块对应这里的 `exposure` 参数。

### 波纹（体积纺锤）

真机上的 Siri 波纹不是几条线，而是一枚**透镜**：上下两条镜像曲线之间填一段白色，
两端收成尖角；彩边只挂在透镜的两条边界上。做法：

- 包络 pow(sin(nx·π), 3.4) 控制振幅，让两端收成尖角；
- 上下两条曲线由同一条正弦生成、互为镜像，之间填出白色透镜；
- 彩边是两条细线，正压在透镜边界上，颜色沿横向走光谱：上缘绿→蓝，下缘红→品红；
- 彩边的剖面沿用洛伦兹式 w = (thick / (dist + 0.32·thick))^k —— 平台芯 + 柔晕；
- 四层只贡献亮度与粗细的错峰入场（0.65s），波形共用一条；
- 整条波纹略微右倾，和真机上的倾角一致。

## 性能

- 玻璃只渲染气泡所在的那块区域，其余像素早退。
- 帧时间连续偏高时自动降档：光谱采样数 9 → 6 → 4，像素比同步下调。

## 文件结构

`@
index.html                 页面骨架（只有画布、灵动岛命中区、一行提示）
styles/siri-glass.css      极简样式
scripts/glass.js           WebGL2 渲染器 + 程序化壁纸 + GLSL
scripts/voice.js           麦克风音量
scripts/app.js             形变编排 + 材质参数（两个版本共用）
embed.js                   站点嵌入入口
versions/params/           参数版：同一套渲染外挂参数面板
`@

## 参考

- Apple —— Liquid Glass 概览、[WWDC25 Session 219](https://developer.apple.com/videos/play/wwdc2025/219/) 与 [HIG · Materials](https://developer.apple.com/design/human-interface-guidelines/materials)（材质行为的官方口径）
- [neeldedkawala/ios-siri-animation](https://github.com/neeldedkawala/ios-siri-animation) —— 体积纺锤波纹与超椭圆形变的主要参考
- [aaaa-zhen/glsl-playground](https://github.com/aaaa-zhen/glsl-playground) —— 液态玻璃材质与 Lorentzian 发光线的参考
- [lzq20121022-tech/the-best-liquid-glass](https://github.com/lzq20121022-tech/the-best-liquid-glass) —— 液态玻璃的光学拆解与 crystal 档描述
- [Hikaru17zx/SiriGlass](https://github.com/Hikaru17zx/SiriGlass) —— 「Siri drop」从灵动岛流出的行为参考
- Wyman, Sloan & Shirley —— *Simple Analytic Approximations to the CIE XYZ Color Matching Functions*（色散加权）

来源与许可见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

## 许可

MIT，见 [LICENSE](LICENSE)。
