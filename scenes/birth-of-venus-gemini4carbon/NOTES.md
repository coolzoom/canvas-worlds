# 《维纳斯的诞生》Carbon 版制作与对照笔记

本目录 `canvas-worlds/scenes/birth-of-venus-gemini4carbon/` 仅复用公有领域原画 [Bouguereau-1879.jpg](Bouguereau-1879.jpg) 与 MakeHuman CC0 原始人体文件（[ensemble/base/](ensemble/base/)），其余天空合成脚本、三版三维着色器、海岸圣殿建筑、雕塑与骨骼群像代码均为独立编写，便于与 `birth-of-venus-gpt6.3a`、`birth-of-venus-gemini4neon` 直接横向对照。

## 关键设计亮点

1. **柱面 3D 无接缝层积云油画天空（[immersion/paint_skies.py](immersion/paint_skies.py)）**
   - 直接在单位圆柱面 $(\cos 2\pi u, \sin 2\pi u, v)$ 上采样三维多倍频噪声与巴洛克斜向层积云体，数学上消除水平 360° 接缝，呼应原作左低右高的斜向晨光构图。
2. **奥赛沙龙互动浮雕 + 石膏素描浮雕检视（[index.html](index.html)）**
   - 采用深紫檀沙龙展墙与第二帝国多阶雕花金框，除「立体」与「原画」外，新增**「素描浮雕」**模式，可直接脱离油画明暗色彩检视七层雕塑网格起伏与法线光影。
3. **帕福斯圆顶爱神圣殿（Tholos）与圣白鸽（[immersion/coast.js](immersion/coast.js) / [air.js](immersion/air.js)）**
   - 东岸海岬建造 12 根凹槽爱奥尼柱围合的古典圆形圣殿（Tholos），西海船帆饰有古希腊太阳圆章，空中飞翔阿佛洛狄忒的圣白鸽与飘落玫瑰花瓣。
4. **22 人次表面散射群像与古典细节（[ensemble/atelier.js](ensemble/atelier.js)）**
   - 基于骨骼地标绘制解剖红晕、多层虹膜高光眼球、维纳斯提香红褐波浪长发、左侧仙女珍珠发簪发髻、右侧仙女爱神香桃木白花冠、小爱神叠层鸽羽翼与透光雪纺丝巾，以及天顶婚神火炬与东云金弓箭。
