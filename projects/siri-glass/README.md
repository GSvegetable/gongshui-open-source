# Siri Glass

用 WebGL2 逐像素重建的**液态玻璃 Siri 界面**。一滴水晶从灵动岛里流出来，穹顶折射与光谱色散在边缘拉出彩虹倒像，你一说话，内部就亮起经典的 Siri 波纹。

这是**纯界面作品**：没有模型、没有云端、没有网络请求。麦克风只在本机测音量，用来驱动玻璃发光。

## 在线预览

https://gsvegetable.github.io/gongshui-open-source/siri-glass/

## 怎么玩

| 操作 | 结果 |
|---|---|
| 点击顶部灵动岛 | 唤醒 Siri：液滴倾泻 → 聆听 → 思考 → 回答 |
| 空格键 | 唤醒 / 收起 |
| Esc | 收起 |
| 底部快捷指令 | 直接触发对应场景（天气 / 计时器 / 行程 / 笑话） |
| 输入框 | 输入「天气」「计时器」「行程」「笑话」等关键词，命中对应的演示脚本 |
| 右上角工具条 | 切换壁纸 / 开关麦克风音量 / 开关朗读 |
| 计时器卡片 | 真实倒计时，可暂停、重置、停止 |

回答内容是预先写好的演示脚本；语音识别与模型被刻意裁掉了，保留下来的是视觉与交互。

## 材质是怎么做的

参考 Apple 公开的 Liquid Glass 三种观感，本作品用的是其中的 **crystal**（iOS 27 Siri 水滴那一档）：无磨砂、无薄纱、整体穹顶折射、边缘出现倒像与彩虹带、底缘一道强高光。

逐像素流程：

1. **形状** —— 超椭圆（n ≈ 2.35）SDF，加上三阶角向晃动做液态形变；倾泻时用平滑最小值把液柱与液滴融成一体。
2. **表面** —— 穹顶高度剖面 h(x) = (1-(1-x)^4)^(1/4)，法线由高度场差分得到。
3. **折射** —— 视线按斯涅尔定律 refract(I, N, 1/n) 折射后投影回背景平面，中心清澈、边缘把背后的内容拉弯。
4. **色散** —— 9 个波长各自折射，按 CIE 1931 色彩匹配函数加权合成，边缘因此出现连续彩虹。
5. **反射** —— Schlick 菲涅尔 + 程序化环境（天顶冷光、左上主光、地面回弹），底缘因此比顶缘更亮。
6. **厚度** —— 内侧接触暗环让玻璃「坐」在背景上，而不是浮着。

声音侧：getUserMedia + AnalyserNode 取本机 RMS 音量驱动发光幅度；speechSynthesis 朗读回复，用 boundary 事件同步波纹。两者都只在本机运行。

## 性能

- 玻璃只渲染灵动岛与液滴所在的那块区域，其余区域早退。
- 帧时间连续偏高时自动降档：光谱采样数 9 → 6 → 4，像素比同步下调。

## 文件结构

`@
index.html                 页面骨架
styles/siri-glass.css      玻璃面板、字幕卡、结果卡片
scripts/glass.js           WebGL2 渲染器 + 程序化壁纸 + GLSL
scripts/voice.js           麦克风音量与语音合成
scripts/app.js             状态机、演示脚本、界面编排
embed.js                   站点嵌入入口
`@

## 参考

- Apple —— Liquid Glass 概览与 [HIG · Materials](https://developer.apple.com/design/human-interface-guidelines/materials)
- [lzq20121022-tech/the-best-liquid-glass](https://github.com/lzq20121022-tech/the-best-liquid-glass) —— 液态玻璃的光学拆解与 crystal 档描述
- [iyinchao/liquid-glass-studio](https://github.com/iyinchao/liquid-glass-studio) —— WebGL2 液态玻璃实现
- [Hikaru17zx/SiriGlass](https://github.com/Hikaru17zx/SiriGlass) —— 「Siri drop」从灵动岛流出的行为参考
- Wyman, Sloan & Shirley —— *Simple Analytic Approximations to the CIE XYZ Color Matching Functions*（色散加权）

来源与许可见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

## 许可

MIT，见 [LICENSE](LICENSE)。
