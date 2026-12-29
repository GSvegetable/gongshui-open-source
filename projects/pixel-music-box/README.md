# 像素八音盒 · Pixel Music Box

一台像素风的纸带八音盒：在纸带上打孔，纸带一格一格走过音梳，音齿落进孔里被拨响。8 根音齿是 C 大调五声音阶，一圈 16 步（4 拍 × 4 个十六分音符），怎么打都不会难听。

- 画面：低分辨率 Canvas 按整数倍放大，所有元素落在逻辑像素网格上；换步时纸带按整格滑动。
- 声音：浏览器实时合成。每一根音齿是一个悬臂梁的泛音叠加（基频、弱二次泛音、很短的非谐「叮」），不加载任何音频文件。
- 不联网、不读取宿主页面的任何数据；纸带图案只存在自己这个 iframe 的 localStorage 里。

## 怎么玩

| 操作 | 结果 |
|---|---|
| 点纸带上的格子 | 打孔 / 补孔 |
| 按住拖动 | 连续打孔（按住期间走带暂停，格子不会从手指下溜走） |
| 空格 | 播放 / 暂停（暂停只是冻结走带，继续时从原来那一步接着走） |
| R / C / S | 随机 / 清空 / 换速度 |
| 方向键 + 回车 | 键盘光标移动与打孔 |

页面一打开会静音演示默认旋律；第一次点击或按键之后才开始发声（浏览器的自动播放策略）。系统开启「减少动态效果」时不自动播放。

## AI 提示词

这件作品带一份提示词：复制它，发给任何一个会写代码的 AI，它就会给你一台同款八音盒
（单文件 HTML，零素材，双击就能玩）。

- [PROMPT.md](PROMPT.md) —— 提示词全文（中英双版）、复刻件与原作的差别、验收清单
- [prompt.zh.txt](prompt.zh.txt) / [prompt.en.txt](prompt.en.txt) —— 提示词正文的唯一真源
- [prompt.js](prompt.js) —— 同一份正文的机器可读版本（window.gongshuiPrompts["pixel-music-box"]）

宫水.com 作品详情面板里的「复制提示词」按钮用的就是这份文本，改提示词后运行
`python3 scripts/build_prompt.py` 重新生成，三处同步。

## 嵌入

```html
<script src="https://gsvegetable.github.io/gongshui-open-source/pixel-music-box/embed.js"></script>
```

也可以直接用 iframe 打开 <https://gsvegetable.github.io/gongshui-open-source/pixel-music-box/>。`?lang=zh-CN|en|ja` 切换按钮与提示的语言。作品支持宿主暂停协议（`gongshui:embed:pause` / `gongshui:embed:resume`）：被暂停时走带停住，音齿上已经在响的余音自然衰减。

## 文件

```text
index.html      页面、像素渲染、合成器与交互（单文件）
embed.js        共享运行时的单脚本嵌入入口
tests/smoke.mjs 零依赖结构检查
PROMPT.md       AI 提示词文档（中英双版）
prompt.zh.txt   提示词正文真源（中文）
prompt.en.txt   提示词正文真源（英文）
prompt.js       提示词正文的机器可读版本（生成物）
CHANGELOG.md    版本记录
```

## 本地检查

```bash
node tests/smoke.mjs
```

## 许可

MIT（见 [LICENSE](LICENSE)）。提示词随作品同许可发布。
