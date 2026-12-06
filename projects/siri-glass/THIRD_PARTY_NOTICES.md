Third-party source and attribution
==================================

本项目的渲染核心为独立实现。下列项目在材质观感、行为时序与算法层面提供了公开参考，
其中可直接复用的数学近似已在下方逐条注明。

1. 液态玻璃材质规格
   https://github.com/lzq20121022-tech/the-best-liquid-glass
   MIT © lzq20121022-tech
   参考其对 Apple 三种观感（regular / clear / crystal）的划分与 crystal 的光学描述
   （无磨砂、无薄纱、整体穹顶折射、边缘倒像与彩虹带、底缘强高光），
   以及超椭圆圆角、穹顶高度剖面、斯涅尔折射与逐波长色散的通用做法。
   本项目未复制其 GLSL 源码，着色器为独立编写。

2. WebGL2 液态玻璃实现
   https://github.com/iyinchao/liquid-glass-studio
   MIT © iyinchao
   作为 WebGL2 端液态玻璃交互形态的对照参考。

3. 「Siri drop」行为
   https://github.com/Hikaru17zx/SiriGlass
   参考其描述的「液滴从灵动岛滑出、像液体一样晃动、随说话发光」的交互时序。

4. Apple Intelligence 边缘光效
   https://github.com/ZCR327/Windows-siri-AI
   MIT
   参考其对第一代 Apple Intelligence 光晕「四向内阴影 + 一层白色雾」的层次拆解，
   本项目据此实现屏幕边缘的虹彩内阴影与旋转亮头。

5. Siri 波形
   https://github.com/kopiro/siriwave
   MIT © 2014-2015 Tomasz Bruchnacki
   参考 iOS 9 之后「白色支撑线 + 蓝 / 红 / 绿三条曲线」的配色与构图，
   本项目的波形方程为独立编写。

6. CIE 1931 色彩匹配函数近似
   Wyman, Sloan & Shirley, *Simple Analytic Approximations to the CIE XYZ Color Matching
   Functions*, Journal of Computer Graphics Techniques 2(2), 2013.
   色散加权使用该文公开的高斯近似（multi-lobe fit），公式为公开发表。

7. 历史版本
   1.x 的渲染核心基于 aaaa-zhen/glsl-playground 的 liquid-glass.html（MIT © aaaa-zhen）。
   2.0 已整体重写，不再包含该文件的代码；此处保留来源记录以说明项目沿革。

Liquid Glass 与 Siri 是 Apple Inc. 的商标。本项目为独立致敬，与 Apple 无隶属或背书关系，
不包含任何 Apple 素材。
