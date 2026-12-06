Third-party source and attribution
==================================

本项目的渲染核心为独立实现。下列项目在材质观感、行为时序与算法层面提供了公开参考，
其中可直接复用的数学近似与做法已在下方逐条注明。

1. iOS Siri 动画复刻（体积纺锤波纹与超椭圆形变）
   https://github.com/neeldedkawala/ios-siri-animation
   MIT
   本项目的波纹做法主要参考自这里：包络 pow(sin(nx·π), pinTaper) 让两端收尖、
   四层各自错峰入场、芯部用 (thick/(dist+0.32·thick))^k 的洛伦兹剖面。
   2.3 起把波纹改成「上下镜像曲线之间填一段白色透镜、彩边压在两条边界上」的结构，
   颜色排布按真机截图重新标定，这部分为自写。
   形状部分参考其「胶囊 ⇄ 超椭圆」的距离场插值思路与 n=2.4 的连续曲率取值。
   本项目的 GLSL 为独立编写，参数按真机截图重新标定。

2. 液态玻璃材质与 Lorentzian 发光线
   https://github.com/aaaa-zhen/glsl-playground
   MIT © aaaa-zhen
   参考其液态玻璃 demo 的透镜折射与色差做法，以及 Siri wave demo 里
   「1/(d+t) 发光线 + Lorentzian 衰减」与 supercircle SDF 的通用思路。

3. 液态玻璃材质规格
   https://github.com/lzq20121022-tech/the-best-liquid-glass
   MIT © lzq20121022-tech
   参考其对 Apple 三种观感（regular / clear / crystal）的划分与 crystal 的光学描述
   （无磨砂、无薄纱、整体穹顶折射、边缘倒像与彩虹带、底缘强高光），
   以及超椭圆圆角、穹顶高度剖面、斯涅尔折射与逐波长色散的通用做法。
   本项目未复制其 GLSL 源码，着色器为独立编写。

4. WebGL2 液态玻璃实现
   https://github.com/iyinchao/liquid-glass-studio
   MIT © iyinchao
   作为 WebGL2 端液态玻璃交互形态的对照参考。

5. 「Siri drop」行为
   https://github.com/Hikaru17zx/SiriGlass
   参考其描述的「液滴从灵动岛滑出、像液体一样晃动、随说话发光」的交互时序。

6. Apple Intelligence 边缘光效
   https://github.com/ZCR327/Windows-siri-AI
   MIT
   参考其对第一代 Apple Intelligence 光晕「四向内阴影 + 一层白色雾」的层次拆解。

7. Siri 波形
   https://github.com/kopiro/siriwave
   MIT © 2014-2015 Tomasz Bruchnacki
   参考 iOS 9 之后「白色支撑线 + 蓝 / 红 / 绿三条曲线」的配色与构图。

8. CIE 1931 色彩匹配函数近似
   Wyman, Sloan & Shirley, *Simple Analytic Approximations to the CIE XYZ Color Matching
   Functions*, Journal of Computer Graphics Techniques 2(2), 2013.
   色散加权使用该文公开的高斯近似（multi-lobe fit），公式为公开发表。

10. Apple 官方口径
    WWDC25 Session 219（Liquid Glass）与 HIG · Materials。本项目按其中的公开描述实现材质行为：
    「不是淡入淡出，而是逐渐调制光线弯曲与 lensing」「尺寸变大时阴影更深、折射更明显、
    散射更柔」「高光沿轮廓游走」「触摸时从内部点亮并蔓延」；以及 clear 材质叠在很亮背景上时
    建议加 35% 不透明压暗层。折射率取冕牌玻璃 n_d = 1.5168（实现取 1.52）。
    以上均为公开的行为描述与物理常数，本项目未使用任何 Apple 素材、专有代码或未公开的
    Siri 气泡视觉参数。

11. 历史版本
   1.x 的渲染核心基于 aaaa-zhen/glsl-playground 的 liquid-glass.html（MIT © aaaa-zhen）。
   2.0 已整体重写，不再包含该文件的代码；此处保留来源记录以说明项目沿革。

Liquid Glass 与 Siri 是 Apple Inc. 的商标。本项目为独立致敬，与 Apple 无隶属或背书关系，
不包含任何 Apple 素材。
