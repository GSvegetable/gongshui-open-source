# 水银实验室 · Mercury Lab

水银实验室是宫水开源作品集中的 Android 原生物理小游戏。玩家通过改变重力方向，操控具有形变效果的水银团块穿过障碍并抵达目标。

## 当前原型 0.4.0

- 手动模式：屏幕左下角虚拟摇杆改变重力方向。
- 陀螺仪模式：读取 Android 加速度传感器，倾斜手机改变重力方向。
- 三种初始场景：初遇、折返、迷宫。
- 点击墙体可旋转障碍方向。
- 可添加水银团块，最多同时操控 4 枚；所有团块进入终点后完成关卡。
- 支持重置与切换关卡。

当前液体采用 Canvas 绘制的可变形软团块近似模型，包含惯性、弹性形变和墙体碰撞；这是可玩的第一版物理原型，并非完整流体力学求解器。后续可继续升级为粒子/压力场流体模拟。

## 项目结构

- `android/`：Android Studio 原生项目。
- `android/app/src/main/assets/mercury-game/index.html`：小游戏场景、渲染与游戏逻辑。
- `android/app/src/main/assets/liquid-toggle/`：原水银开关 V4 资源保留，未修改，供后续复用参考。

## 构建

使用 Android Studio 打开 `android/`，或在该目录执行：

```bash
gradle assembleDebug
```

需要 JDK 17、Android SDK 35 和 Gradle 8.9。APK 输出在 `android/app/build/outputs/apk/debug/app-debug.apk`。

## 操作

1. 手动：按住左下角摇杆，朝希望水银移动的方向拖动。
2. 陀螺仪：点击“陀螺仪”，然后倾斜手机。
3. 墙体：点击墙壁附近，将其旋转 45°。
4. ＋水银：添加团块；所有团块都抵达发光终点即可完成。

## 平台说明

- 重力传感器由 Android 原生 SensorManager 读取，再传入 WebView 游戏逻辑。
- 不需要网络权限。
- 桌面小组件仍是启动入口；小游戏本身在 App 的沉浸式页面运行。
