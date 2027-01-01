# 薯条 360° · Fries 360

> **Live demo:** <https://gsvegetable.github.io/gongshui-open-source/fries/versions/2.0/> · **Source:** <https://github.com/GSvegetable/gongshui-open-source/tree/main/projects/fries> · **Version:** `2.0.0` · **License:** [MIT](LICENSE)

一盘薯条的 360° 展示。绕着一盘薯条转一圈，看清每一面焦脆的棱。

- **薯条本体**：一根薯条是一个被噪声切过的多面体——切面由一个 2D 值噪声（对角线插值）决定，表面再叠一层更细的噪声做焦斑。
- **表皮**：焦斑、盐粒、颜色全在运行时生成，没有一张贴图文件。
- **盐**：从薯条棱上掉下来的盐粒，用 InstancedMesh 一次画完，每颗都是随机朝向的四面体。
- **场景**：2.0 起是一张真的桌面——深色木桌、暖色主光加冷色轮廓光、雾，桌面还带一层镜像反射。
- **后期**：SSAO → 景深 → 辉光 → 调色与胶片颗粒，全部是手写着色器。

## 怎么玩

| 操作 | 结果 |
|---|---|
| 拖动 | 绕着薯条转 |
| 滚轮 / 双指捏合 | 拉近 / 拉远 |
| 上下拖动 | 抬高 / 压低视点 |
| 放着不动 | 慢慢自转 |

URL 参数可以手动压画质：`?dpr=1&msaa=0&ssao=0&bloom=0&refl=0`。

## 版本

| 版本 | 内容 |
|---|---|
| 1.0 | 一盘薯条，噪声切面的多面体、程序生成的盐粒、简单布光，绕着转 |
| 2.0 | 完整桌面场景：次表面散射的薯条材质、SSAO、景深、辉光、桌面反射、调色与颗粒，并按帧率自动降级 |

## 嵌入

```html
<script src="https://gsvegetable.github.io/gongshui-open-source/fries/embed.js"></script>
```

也可以直接用 iframe 打开 <https://gsvegetable.github.io/gongshui-open-source/fries/>，其他版本在 `versions/` 下。作品支持宿主暂停协议（`gongshui:embed:pause` / `gongshui:embed:resume`）：被暂停时渲染循环停住。

## 文件

```text
index.html               版本 1.0：简单的薯条转盘
versions/2.0/index.html  版本 2.0：桌面场景 + 后期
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
