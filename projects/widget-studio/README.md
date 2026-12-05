# Widget Studio

Widget Studio 是宫水开源作品集中的 Android 原生桌面小组件实验项目。

当前阶段只搭建最小可运行骨架：
- 一个纯白、无工具栏、无业务内容的空白 Activity，作为应用入口与后续设置页承载位置。
- 一个原生 Android App Widget 示例，证明安装后可以从系统桌面的小组件选择器添加。
- 使用 Android 原生 Kotlin + XML RemoteViews，不依赖悬浮窗权限。
- GitHub Actions 自动构建 Debug APK，并将 APK 作为 Actions Artifact 提供下载。

## 项目结构

`android/` 是可由 Android Studio 直接打开的 Gradle 项目。

## 构建

使用 Android Studio 打开 `android/` 目录，等待 Gradle Sync 后运行 app。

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
4. 将“Widget Studio”组件拖到桌面。

不同厂商启动器的入口名称和展示样式可能略有区别。

## 当前边界

目前这是基础骨架，不是完整的小组件编辑器。暂不申请网络、存储、悬浮窗等权限，也不接入账号或后台服务。后续每种桌面组件都应作为独立的 AppWidgetProvider / RemoteViews 能力逐步添加。

## 技术基线

- Kotlin
- Android Gradle Plugin 8.7.3
- Gradle 8.9
- compileSdk / targetSdk 35
- minSdk 26
- JDK 17
