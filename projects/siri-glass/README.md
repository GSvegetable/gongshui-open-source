# Siri Glass

把 iOS 27 的 Siri 气泡搬进浏览器：顶部的灵动岛被轻点一下，撑成**黑顶 + 液态玻璃**的大气泡，中间那束 Siri 波纹随你的声音起伏。

2.5.0 起改用苹果灵动岛的真实设计语言重做展开态（黑色胶囊、超椭圆圆角、弹簧形变、错峰内容布局）；2.2.0 的液态玻璃气泡原版仍保留在版本列表里。

没有模型、没有云端、没有网络请求。麦克风只在本机测音量来驱动波纹，音频不出设备。

## 在线预览

https://gsvegetable.github.io/gongshui-open-source/siri-glass/

## 怎么玩

| 操作 | 结果 |
|---|---|
| 轻点顶部灵动岛 | 挂出 / 收回 Siri 水滴 |
| 空格键 | 挂出 / 收回 |
| Esc | 收回 |
| 点玻璃 | 让它收拢思考 |
| 静音约 1.5 秒 | 自动收拢思考；再出声回到聆听 |

水滴挂出后进入聆听，对着麦克风说话，波纹会跟着你的音量涨落；没有麦克风时会用合成的音节包络驱动，演示不会哑掉。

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

### 波纹（体积纺锤）

真机上的 Siri 波纹不是几条线，而是一根**发光纺锤**：两端收尖，中间白核，上下泛出彩色边。做法：

- 包络 pow(sin(nx·π), 3.4) 控制厚度，让两端收成尖角；
- 四层谐波各有振幅 / 粗细 / 相位权重，逐层错峰入场；
- 芯部用洛伦兹剖面 w = (thick / (dist + 0.32·thick))^1.35 —— 平台芯 + 柔晕；
- 多层在中央交汇、累积密度过阈值时烧出白核；
- 红、绿、蓝按相位错开，彩边自然分开，不需要额外描边。

## 性能

- 玻璃只渲染气泡所在的那块区域，其余像素早退。
- 帧时间连续偏高时自动降档：光谱采样数 9 → 6 → 4，像素比同步下调。

## 文件结构

`@
index.html                 页面骨架（只有画布、灵动岛命中区、一行提示）
styles/siri-glass.css      极简样式
scripts/glass.js           WebGL2 渲染器 + 程序化壁纸 + GLSL
scripts/voice.js           麦克风音量
scripts/app.js             形变编排
embed.js                   站点嵌入入口
`@

## 参考

- Apple —— Liquid Glass 概览与 [HIG · Materials](https://developer.apple.com/design/human-interface-guidelines/materials)
- [neeldedkawala/ios-siri-animation](https://github.com/neeldedkawala/ios-siri-animation) —— 体积纺锤波纹与超椭圆形变的主要参考
- [aaaa-zhen/glsl-playground](https://github.com/aaaa-zhen/glsl-playground) —— 液态玻璃材质与 Lorentzian 发光线的参考
- [lzq20121022-tech/the-best-liquid-glass](https://github.com/lzq20121022-tech/the-best-liquid-glass) —— 液态玻璃的光学拆解与 crystal 档描述
- [Hikaru17zx/SiriGlass](https://github.com/Hikaru17zx/SiriGlass) —— 「Siri drop」从灵动岛流出的行为参考
- Wyman, Sloan & Shirley —— *Simple Analytic Approximations to the CIE XYZ Color Matching Functions*（色散加权）

来源与许可见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

## 许可

MIT，见 [LICENSE](LICENSE)。
