# 水银 · Mercury

一个极简的水银互动实验：画面里只有一团液态和一面墙。

## 当前版本

- 米白色作为整个画面的底色。
- 只保留一团可形变的银色液态和一面墙。
- 点击或拖动屏幕，水银会朝触点方向移动。
- 不使用陀螺仪、虚拟摇杆、关卡、按钮、目标点或额外 HUD。
- 原水银开关 V4 资源保留在 assets 中，未修改。

水银使用 Canvas 绘制的软团块近似模型，具有惯性、形变和墙体碰撞；并非完整流体力学求解器。

## 项目结构

- `android/`：Android Studio 原生项目。
- `android/app/src/main/assets/mercury-game/index.html`：极简互动场景。
- `android/app/src/main/assets/liquid-toggle/`：原水银开关 V4 资源。

## 构建

使用 Android Studio 打开 `android/`，或在该目录执行：

```bash
gradle assembleDebug
```

需要 JDK 17、Android SDK 35 和 Gradle 8.9。APK 输出在 `android/app/build/outputs/apk/debug/app-debug.apk`。

## 操作

点击屏幕任意位置，水银朝该位置移动；按住并拖动，可以持续改变它前进的方向。
