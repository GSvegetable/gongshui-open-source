# Widget Studio

Widget Studio 是宫水开源作品集中的 Android 原生桌面小组件实验项目。

当前包含：
- 一个纯白、无工具栏、无业务内容的空白 Activity。
- 一个基础容器示例小组件。
- 水银液态开关：以原生 Canvas 绘制深色金属胶囊与镜面水银球，点击桌面组件即可切换 ON / OFF，状态按每个组件实例保存。
- GitHub Actions 自动构建 Debug APK 并上传 Artifact。

水银组件参考 projects/liquid-toggle/versions/4.0.0/ 的 Mercury Motion 视觉方向。Android 桌面小组件使用系统 RemoteViews，不能直接运行原作品的 WebGL2 / Canvas Web Component，因此这里采用原生 Bitmap 渲染适配；网页原作及其各版本均保持不变。

## 项目结构

android/ 是可由 Android Studio 直接打开的 Gradle 项目。

## 构建

使用 Android Studio 打开 android/ 目录，等待 Gradle Sync 后运行 app。

命令行构建（需安装 JDK 17、Android SDK 35 和 Gradle 8.9）：

```bash
gradle assembleDebug
```

APK 输出位置：

```
android/app/build/outputs/apk/debug/app-debug.apk
```

## 安装与添加桌面组件

1. 安装构建出的 APK。
2. 长按 Android 桌面空白处，打开“小组件 / Widgets”。
3. 找到 Widget Studio。
4. 选择“水银液态开关”并拖到桌面。
5. 点击水银球即可切换状态；再次点击切回。

不同厂商启动器的入口名称和展示样式可能略有区别。

## 当前边界

- 不需要悬浮窗、网络或存储权限。
- 桌面组件的交互由 Android AppWidget / RemoteViews 承载，当前提供点击切换；原 WebGL 物理模拟、拖拽、陀螺仪和连续液体动画无法直接嵌入 RemoteViews。
- 网页原作没有被修改。后续可在独立 Activity 中承载完整实时模拟体验。

## 技术基线

- Kotlin
- Android Gradle Plugin 8.7.3
- Gradle 8.9
- compileSdk / targetSdk 35
- minSdk 26
- JDK 17
