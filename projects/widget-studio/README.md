# Widget Studio

Widget Studio 是宫水开源作品集中的 Android 原生桌面小组件实验项目。

当前包含：
- 一个基础容器示例小组件。
- 水银液态开关桌面入口：桌面卡片点击后，打开沉浸式体验界面，运行原作品 Mercury Switch V4 的原始 Web Component、物理模拟与 WebGL2 镜面渲染。
- 原作品的 HTML / JavaScript 以本地 assets 方式打包，不依赖网络；网页原作仓库及原始文件保持不变。
- GitHub Actions 自动构建 Debug APK 并上传 Artifact。

## 关于 Android 桌面小组件的实现边界

Android AppWidget 的 RemoteViews 不允许直接承载 WebView、自定义 View 或 WebGL 上下文。因此桌面卡片本身是体验入口，点击后进入沉浸式 WebView；实际交互使用原作 V4 引擎，而不是重新画一个外观相似的静态开关。原作的拖动、液体形变、飞溅粒子、镜面环境反射，以及设备倾斜（系统/浏览器允许时）由原始实现负责。

## 项目结构

android/ 是可由 Android Studio 直接打开的 Gradle 项目。原始开关资源位于：
- android/app/src/main/assets/liquid-toggle/index.html
- android/app/src/main/assets/liquid-toggle/mercury-switch-v4.js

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

## 安装与体验

1. 安装构建出的 APK。
2. 长按 Android 桌面空白处，打开“小组件 / Widgets”。
3. 找到 Widget Studio。
4. 选择“水银液态开关”并拖到桌面。
5. 点击桌面卡片，进入原作 V4 的沉浸式交互体验。

不同厂商启动器的入口名称和展示样式可能略有区别。

## 权限与限制

- 不需要网络、存储或悬浮窗权限；原始 HTML 与 JavaScript 均在 APK 内。
- 真实液态交互在沉浸式 WebView 页面中运行。Android 系统不允许 AppWidget RemoteViews 直接运行 WebGL2，因此不能在桌面卡片内部原样运行完整物理引擎。
- WebGL2 由设备 Android System WebView / GPU 支持情况决定；不支持 WebGL2 的设备会使用原作自带的 2D fallback。
- 网页原作未被修改。

## 技术基线

- Kotlin + Android WebView
- Android Gradle Plugin 8.7.3
- Gradle 8.9
- compileSdk / targetSdk 35
- minSdk 26
- JDK 17
