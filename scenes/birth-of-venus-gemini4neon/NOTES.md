# 《维纳斯的诞生》V2 独立重制笔记与对照记录

本作品在独立目录 `canvas-worlds/scenes/birth-of-venus-gemini4neon/` 中按原方法完整重制了互动浮雕、360° 单人场景与 22 人 MakeHuman 骨骼群像三个离线 HTML 版本，以便与原版 [birth-of-venus-gpt6.3a](../birth-of-venus-gpt6.3a/) 并排对照。

## 01　素材复用与自主创作边界

- **复用公有领域/CC0 原始输入**：直接复用维基共享资源 4014 × 5670 高清照片 [Bouguereau-1879.jpg](Bouguereau-1879.jpg)（奥赛博物馆 RF 253）及 [ensemble/base/](ensemble/base/) 中的 MakeHuman CC0 基础网格、4 个体型目标、默认骨骼与权重文件。
- **自主绘制 360° 全景天空**：由于在线图像生成接口临时 503 不可用，编写了可复现的程序化油画天空脚本 [immersion/gen_sky.py](immersion/gen_sky.py)，以布格罗原作特有的珍珠乳白、玫瑰杏桃、熏衣草紫云影与蔚蓝天顶为色谱，结合周期球面光照（彻底消除 360° 接缝）与多尺度画布肌理，生成了 2172 × 724 的 [dawn.png](immersion/dawn.png) 与 [west.png](immersion/west.png)。
- **三版源码全面重写**：浮雕、海面着色器、海岸建筑、Marching Cubes 雕塑、MakeHuman 骨骼蒙皮与 Catmull–Clark 细分、次表面散射油画肤质、32 向 AO 烘焙及交互调姿界面均为独立编写实现。

## 02　三个版本的关键实现差异

1. **互动浮雕（[index.html](index.html)）**
   - 保留 7 层景深结构与多尺度金字塔遮挡修补，同时从浮雕高度场求取解析法线，新增随倾斜角度响应的「展厅侧光与油画罩光高光」（可一键开关，切回「原画」则 100% 保持像素原貌）。
   - 细节导览由 3 处扩展为 4 处（维纳斯、云中爱神、海螺号角、海豚双童），配多阶鎏金画框与作品档案弹层。
2. **360° 单人海上幻境（[venus-360.html](venus-360.html)）**
   - [immersion/sculpt.mjs](immersion/sculpt.mjs) 使用光滑多项式 SDF 混合 + 4 轮 Taubin 体积保真拉普拉斯平滑，生成 92,192 顶点 / 184,388 三角面的高顺滑维纳斯网格，改善侧视腰髋衔接。
   - 海洋着色器（[immersion/sea.js](immersion/sea.js)）引入多波叠加、平面镜面反射、浪脊翡翠次表面透光与动态贝壳浪花环；远岸采用地中海火焰形柏树、凹槽大理石多立克神殿与古希腊双层桨战船。
3. **22 人骨骼群像调姿（[venus-ensemble.html](venus-ensemble.html)）**
   - **布格罗油画次表面散射肤质**：[ensemble/atelier.js](ensemble/atelier.js) 基于 MakeHuman 骨骼地标（眼、唇、眉、双颊、肩肘膝）绘制柔和解剖红晕与五官，并结合 32 方向 Fibonacci 球面 AO（[ensemble/light.mjs](ensemble/light.mjs)）、暖红次表面散射、晨光金边与爱琴海青绿底反光，显著消除平面塑料感与惨白感。
   - **古典配饰与层次**：小爱神改用多片叠层鸽羽翼与半透明透光丝带（不再使用硬质短袍），并为天顶与东云爱神补齐原作中的婚神金火炬与爱神金弓箭；海神改为古典褶皱海绿腰布与修长粉唇螺旋海螺；空中队列周围融入柔和的 3D 半透明晨雾云团。

## 03　离线验收与视觉迭代修复

使用 Playwright + 无头 Chrome 在严格离线模式（`offline: true`）下逐页检验并截图审阅，共发现并修复了两轮问题：
- 第一轮修正了 `THREE.Group.lookAt` 导致初始相机反向朝向海上画廊的 180° 偏差、画框正面三角面绕序、海上画廊顶拱方向与手机端按钮换行。
- 第二轮修复了柏树顶点负零次幂 `NaN` 警告、巨贝正反开合方向与圆润扇瓣、前景海豚尺度与位置避免穿插爱神、海神腰布背面穿帮、海螺局部坐标系对齐以及丝带/羽翼背光偏暗问题。

全部三版均通过 `npm test -- birth-of-venus-gemini4neon` 与 `npm run build -- birth-of-venus-gemini4neon` 校验，浏览器控制台、页面异常及外网请求均为 0。
