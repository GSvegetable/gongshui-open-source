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

## 材质是怎么做的

参考 Apple 公开的 Liquid Glass 三种观感，本作品用的是其中的 **crystal**（iOS 27 Siri 水滴那一档）：无磨砂、无薄纱、整体穹顶折射、边缘出现倒像与彩虹带、底缘一道强高光。

逐像素流程：

1. **形状** —— 圆角矩形 SDF；圆角半径从胶囊的 h/2 过渡到 squircle 的 0.48w，顶部固定锚点，所以是「同一个东西长大」而不是换了个图形。
2. **黑顶** —— 气泡上半部分保持纯黑，下边界是一条微微下凹的软曲线，光晕会溢到黑区里。
3. **折射** —— 视线按斯涅尔定律 refract(I, N, 1/n) 折射后投影回壁纸平面，中心清澈、边缘把背后的内容拉弯。
4. **色散** —— 9 个波长各自折射，按 CIE 1931 色彩匹配函数加权合成，边缘因此出现连续彩虹。
5. **反射** —— Schlick 菲涅尔 + 程序化环境（左上主光、天顶冷光、地面回弹），底缘一道细亮线。
6. **波纹** —— 四条几乎重合的正弦曲线合成一条厚缎带；红、绿、蓝以不同相位偏移各算一遍，彩边自然分开，不需要额外描边。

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
- [lzq20121022-tech/the-best-liquid-glass](https://github.com/lzq20121022-tech/the-best-liquid-glass) —— 液态玻璃的光学拆解与 crystal 档描述
- [Hikaru17zx/SiriGlass](https://github.com/Hikaru17zx/SiriGlass) —— 「Siri drop」从灵动岛流出的行为参考
- Wyman, Sloan & Shirley —— *Simple Analytic Approximations to the CIE XYZ Color Matching Functions*（色散加权）

来源与许可见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

## 许可

MIT，见 [LICENSE](LICENSE)。
