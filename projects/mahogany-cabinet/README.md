# 桃花心木收藏柜 · Mahogany Cabinet

> **Live demo:** <https://gsvegetable.github.io/gongshui-open-source/mahogany-cabinet/versions/2.0/> · **Source:** <https://github.com/GSvegetable/gongshui-open-source/tree/main/projects/mahogany-cabinet> · **Version:** `2.0.0` · **License:** [MIT](LICENSE)

一只乔治风格的 3D 桃花心木收藏抽屉柜。柜体、饰面板、抽屉和铜拉手全是代码搭的，没有一个模型文件，木皮贴图也是运行时用 canvas 画出来的。

- **柜体**：箱体 + 两条圆角立柱 + 上下横纹包边，正面是火焰纹对拼的饰面板。
- **抽屉**：四只高度不同（.34 / .38 / .44 / .5）的对拼面板抽屉，横向直纹木皮，抽屉面上走黄杨木嵌线。
- **拉手**：玫瑰花座 + 天鹅颈铜管拉手，2.0 起拉手挂在铰链上，拉开抽屉时它会晃。
- **木皮贴图**：运行时画在 1024 × 512 的 canvas 上——火焰纹是几组不同频率的条带函数叠出来的，再掺 16000 个孔洞；直纹木皮沿长边走纹。
- **声音**：关抽屉、抽屉停住、敲一敲、拉手碰到铁皮，全部由 `knock()` 合成——低频木质敲击加一段指数衰减。

## 怎么玩

| 操作 | 结果 |
|---|---|
| 在抽屉上拖动 | 把抽屉拉开 / 推回去 |
| 在空白处拖动 | 转动柜子看各个面 |
| 滚轮 / 双指捏合 | 拉近 / 拉远 |
| 右下角「声音开」 | 开关木头摩擦声 |

## 版本

| 版本 | 内容 |
|---|---|
| 1.0 | 抽屉沿轨道平移进出，柜体与木皮贴图 |
| 2.0 | 抽屉改成绕铰链摆动（拉出后下垂、滑动时轻微歪扭）、面板按正弦场微微起伏、拉手会晃、木皮纹理更细，并补上拉手碰响与边角磨损 |

两个版本可以互相切换，2.0 的摆动物理不会影响 1.0 的轨道手感。

## 嵌入

```html
<script src="https://gsvegetable.github.io/gongshui-open-source/mahogany-cabinet/embed.js"></script>
```

也可以直接用 iframe 打开 <https://gsvegetable.github.io/gongshui-open-source/mahogany-cabinet/>，其他版本在 `versions/` 下。作品支持宿主暂停协议（`gongshui:embed:pause` / `gongshui:embed:resume`）：被暂停时渲染循环停住。

## 文件

```text
index.html               版本 1.0：抽屉沿轨道平移
versions/2.0/index.html  版本 2.0：抽屉绕铰链摆动
embed.js                 共享运行时的单脚本嵌入入口
tests/smoke.mjs          零依赖结构检查
CHANGELOG.md             版本记录
```

three.js 用的是仓库里共用的 r128（`projects/_embed/vendor/three.min.js`），页面不连任何 CDN。

## 本地检查

```bash
node tests/smoke.mjs
```

## 许可

未单独指定许可。著作权归作者所有，未经许可请勿再分发或复用源码与画面。
