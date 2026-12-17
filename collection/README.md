# 画布的另一面 · 制作与续做

[Markdown 进度表](../PROGRESS.md)　·　[图版和场景清单](catalog.json)　·　[人工复核记录](review.json)

## 先看哪里

完成[本地构建](#断点续做)后，打开 `collection/gallery.html` 浏览画廊，打开 `collection/progress.html` 筛选进度。画廊按原文编号排列。可以搜索作者、标题或编号，用布景筛选，或者只看还没有从画廊点开的作品。浏览标记保存在本机浏览器里，清除浏览器数据后可能丢失。制作进度保存在项目文件中，和浏览标记分开。

建议从 [01 亚当与夏娃](../scenes/durer-adam-and-eve-gpt6.3a/README.md)、[10 维纳斯的诞生](../scenes/botticelli-birth-of-venus-gpt6.3a/README.md)、[12 泉](../scenes/ingres-source-gpt6.3a/README.md)、[14 创造亚当](../scenes/michelangelo-creation-of-adam-gpt6.3a/README.md) 看起。第 27 件直接打开[布格罗版原有群像](../scenes/birth-of-venus-gpt6.3a/README.md)，原有的浮雕、海景和群像三个入口都保留。群像去掉了模板给成年角色添加的手镯、短裙和维纳斯的头饰，见[制作笔记](../scenes/birth-of-venus-gpt6.3a/NOTES.md)。从原版回到目录时使用浏览器的后退键。

新建的 69 件含 341 位彩绘雕塑人物。人物按原图的体态和衣着分别配置，目前仍是习作。复杂画面的边缘人物、动物、服饰、头发、手势和建筑有简化，某些肢体与座椅、道具或其他人物可能相交或悬空。尤其需要逐组核对第 11、13、14、20、29、37、38、44、59 件。进度表里的角色数仅统计实际置入的模型。

## 怎样看和改

- 直接打开画廊或任意新场景的 study.html。WebGL 2 浏览器可离线运行。目录和前后翻页依赖整套目录的相对位置。
- 原画模式可拖动、用滚轮或双指缩放，双击复位。页面的显示纹理长边至多 3200 像素。全尺寸文件在 `collection/originals/` 和第 27 件目录中，可在清单的 path 字段查询。
- 浮雕模式拖动观察视差，右键平移，滚轮缩放。用景深调节高度。单图估深容易在头发、手指和相互遮挡处拉伸纹理。
- 360° 雕塑模式按 1、3、4 看正面、侧面和背面。空格自动环视，P 打开调姿，R 复位。M 进入漫游，拖动转向，WASD 移动，Q/E 升降。H 隐藏或显示控件。点「对照」把原画留在旁边。
- 调姿时可选人物、单独显示、查看骨架，调整头部、上身和左右肩肘腕髋膝。中断前用「导出姿势」保存 JSON，续做时用「读入姿势」。浏览器刷新会恢复默认姿势。道具没有通用的碰撞或布料解算，个别道具只按默认姿势放置。
- 头显入口需要支持 immersive-vr 的 WebXR 浏览器与安全上下文。没有使用实体头显验收。

## 断点续做

下一次打开 [进度表](../PROGRESS.md)，优先处理缺件或待测行，然后按编号精修。把完成情况写入 [review.json](review.json) 对应编号的 note 和 next 字段。进度表由脚本重建，直接改表格会在下次刷新时被覆盖。已有的来源、骨骼和关节方向足够重建页面，日常调整无需重新跑模型。

命令均从 canvas-worlds 根目录执行。这里以第 12 件为例。

```sh
node collection/progress.mjs
node collection/run.mjs check 12
node collection/run.mjs build 12
python3 collection/verify.py 12
node collection/progress.mjs
```

也可传入多个编号。省略编号会处理整批新作。第 27 件的构建和模型检查仍使用原来的 `npm run build -- birth-of-venus-gpt6.3a` 与 `npm test -- birth-of-venus-gpt6.3a`。新作也支持仓库的单场景命令。若只改画廊模板，执行 `node collection/run.mjs gallery`。目录下的 init 用于首次生成脚手架，会重写场景说明文件，无需在日常精修中运行。

构建需要 Node.js 22.12 以上、项目 npm 依赖及 macOS 的 sips。从 Git 克隆后，安装依赖并运行 `python3 collection/restore.py` 校验和恢复未跟踪的原图及纹理，再构建画廊和第 27 件。它只下载缺件，文件摘要不符时保留已有文件并报出编号。来源站换版或不可访问时，需要按来源记录核对历史版本。原图、缩略图和生成的页面均保留在本机。

```sh
npm ci
python3 collection/restore.py
node collection/run.mjs build
npm run build -- birth-of-venus-gpt6.3a
python3 collection/verify.py
node collection/progress.mjs
```

最后两条命令用于复测和刷新进度。浏览器检查需要安装 Python Playwright（`python3 -m pip install playwright`）和 Google Chrome。脚本在断网浏览器中开启作品，检查画廊、视图切换、模型数、WebGL 上下文、侧后方快捷键、关节滑块、单人模式和复位。第 27 件沿用原有页面，仅做 WebGL 与视角快捷键检查。部分页面另查 390 × 844 竖屏布局。每通过一页就更新 [verification.json](verification.json)。无参数续跑会跳过哈希未变且通过的页面，指定编号会强制复测，并在 .cache 内保存截图。自动检查不能代替逐人的美术复核。

## 从保存网页到三维场景

1. 只读取本地保存网页中正文的有序图文。排除工具栏、头像、封面重复和尾部推荐。正文的 70 个编号中，原配图 68 个可读。保留第 26 和 35 两种取景。第 22 件把原文的拼图拆成两个画板，因此 70 行对应 71 份来源记录。
2. 按画家、年代、馆藏、画题检索公开图版。使用本地 OpenCV 的 SIFT 特征和 RANSAC 单应性检验构图。清单的 inliers 记录匹配内点数，仅用于比对构图。双联图、画框和裁切会显著影响数量。第 69、70 件的原配图文件缺失，以原文馆藏、题名、年代和构图描述补配，没有像素比对。每份图版都记录了来源页、尺寸和 SHA-256。时代、作者与标题以原文索引为主，未进行全面的艺术史归属审订。
3. 第 49 件外部预览为 345 × 700，原文另有 400 × 837 文件 a784bad7.jpeg。第 50 件外部图为 435 × 576。两件都需补更清楚的版本。第 03、09、15、22、36、46 件的部分来源含实拍外框。第 07、58 件仅制作花环、面具和着衣雕塑等象征构图，保留来源，不生成原画视图或浮雕。
4. [prepare.py](prepare.py) 使用 [Depth Anything V2 Small 的 ONNX 版本](https://huggingface.co/onnx-community/depth-anything-v2-small) 推算相对深度，过滤噪声后写出 256 × 256 采样点。浮雕的每块画板有 65,536 个顶点。正交投影保持正面构图，边缘高度平滑收回至画框。新作的连续曲面与第 27 件手绘七层轮廓的处理方式不同。
5. [catalog.json](catalog.json) 的 cast 给出角色体型、姿势、水平位置和转向。例如 Vfruit.72.-8 表示女性体型、捧果姿势、画幅横向 72% 处、转向 −8°。M 表示男性体型，A 表示着衣的小天使。深度分排和道具布置由 [poses.js](poses.js) 和 [world.js](world.js) 控制。[landmarks.py](landmarks.py) 使用 [YOLOv8n Pose ONNX](https://huggingface.co/Xenova/yolov8n-pose) 在原图上检测 17 个关键点，按人物位置做一对一匹配。66 件有 202 组候选记录。低置信度点留空。65 件中的 197 位人物至少有一段肢体方向通过筛选。将肩、肘、腕、髋、膝、踝的连线投影到画面平面，限制旋转幅度，保持骨长。检测不到或被遮挡处使用预设和逐人修正。《大宫女》的背身、《草地上的午餐》的席地坐姿、《泉》的双手和《创造亚当》的指尖均有专门调整。检测到一段肢体不代表整个人物已复核。
6. [costumes.json](costumes.json) 按编号逐人记录画上可见的衣着，顺序与 cast 一致。`-` 表示不添衣饰，`leaf` 是叶片，`turban` 是头巾，`wrap` 是腰间披布，`gown` 是长裙。冒号后的六位十六进制数是主色。[figure.js](figure.js) 将衣料附在人体的原始网格上，并随髋、膝和脚踝更新裙褶。先对照图版，再更改对应项。不能根据性别统一加衣服。小天使保留着短袍的雕塑造型，07、58 保留象征构图。单张图无法确定背面裁剪和遮挡下的衣褶。
7. 复用[原场景的 MakeHuman 数据](../THIRD_PARTY.md)、163 骨骼层级、双四元数蒙皮、发型、云天和海面。每个角色都有实体网格。侧面、背面、遮挡部分和环境均为推演。构建程序内嵌 Three.js、骨架、渲染程序、图版和深度数据。

如需重跑推理，使用 Python 3、NumPy、OpenCV 和 ONNX Runtime。两个模型均是各自仓库的 onnx/model.onnx。重新估计关节方向会改写整份 directions.json。先更新 catalog.json 的图源、尺寸和哈希，再对更换图版的编号执行 prepare。只有在需要重新估计关节时运行 landmarks。更改 cast 顺序时一并检查服饰表、人物匹配和按序号设置的手工修正。

```sh
python3 collection/prepare.py /path/to/depth.onnx 12
python3 collection/landmarks.py /path/to/pose.onnx
```

| 模型 | 本次使用的 SHA-256 |
| --- | --- |
| Depth Anything V2 Small | afb6a5c28f3b6bf1618c6e43f02073ef9dfdc70e937502d51603e57b0a1df10c |
| YOLOv8n Pose | 04f6d2416266f2aba6c5ba8b26de33ed9eba3279f972ac02e33f9f1366547586 |

清单中的来源链接指向各图版的说明页。原作、摄影图版、参考模型和软件各有使用条件，尚未按逐件公开再分发做完许可核验。本批提交包含场景源码、图源记录、关节数据和深度采样。新增原始图版、浏览纹理和离线 HTML 仅在本机生成或恢复。
