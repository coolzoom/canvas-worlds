# 《维纳斯的诞生》Opus 5.5 重制版

本目录按项目原有方法，独立重做了威廉·布格罗 1879 年《维纳斯的诞生》的三个离线版本：互动浮雕、360° 海上雕塑和 22 人骨骼群像。[birth-of-venus-gpt6.3a](../birth-of-venus-gpt6.3a/) 与 [birth-of-venus-gemini4neon](../birth-of-venus-gemini4neon/) 保持原样，可以并排对照。

[阅读制作笔记](NOTES.md)，了解从描点到骨骼的完整流程，以及三个目录的差异。

![画家视角下的 22 人群像](ensemble/preview.png)

| 版本 | 文件 | 看点 |
| --- | --- | --- |
| 互动浮雕 | `index.html` | 九个深度层，层轮廓由人物骨架描点和分水岭分割生成。按 L 给各层着色 |
| 360° 海上雕塑 | `venus-360.html` | 按原画轮廓修剪的女神雕塑，正面投射原画。日出在观者身后，西天有维纳斯带 |
| 22 人骨骼群像 | `venus-ensemble.html` | 从画家视点反投影摆出的 MakeHuman 群像。按 O 叠上原画，按 P 调姿 |

三个页面都把高清原画、Three.js 和全部模型打包进单个 HTML，可以离线双击打开。立体页面需要支持 WebGL 2 的浏览器。原画与三维作品含古典艺术人体表现。

## 一份描点，三处使用

在高清照片上为画中 22 人逐一标出头、颈、肩、肘、腕、骨盆、髋、膝、踝等 243 个关节点，存于 [src/figures.json](src/figures.json)。

- 浮雕：[src/trace.py](src/trace.py) 把骨架画成分水岭种子，切出八组人物轮廓，生成 [src/contours.js](src/contours.js)。
- 360° 雕塑：维纳斯的轮廓修剪三维体积，正面因此与原画对齐。
- 群像：同一批关节点经画家视角反投影进三维，成为反向动力学的目标。

## 浮雕版的看法

- 在画上拖动或按方向键改变视角，左右各 24°、上下各 13°。点「摆动」让画面来回转动。
- 双击、滚轮、双指开合或加减键放大，最高 900%。放大后拖动平移，按住 Shift 拖动仍可转动。
- 右侧四个圆形缩略图通往女神、拥吻的小爱神、海螺和海豚。左右方向键切换，Esc 返回全画。
- 「分层」或 L 键给九个深度层着色，右侧列出层名。「原画」显示未经处理的照片。R 回到正面，F 全屏。

转动时，前景人物移开会露出原本被挡住的窄缝。程序按「最近的可见层」决定窄缝属于哪一层，再用该层周围的颜色补齐。海面一带另用逐行指数滤波延续水平波纹。核对笔触请切到「原画」。

## 来源

- 原画：布格罗，《Naissance de Vénus》，1879 年，布面油画，300 × 215 厘米，巴黎奥赛博物馆，RF 253。[馆藏记录](https://www.musee-orsay.fr/fr/oeuvres/naissance-de-venus-16649)。
- 照片：[维基共享资源](https://commons.wikimedia.org/wiki/File%3AWilliam-Adolphe_Bouguereau_%281825-1905%29_-_The_Birth_of_Venus_%281879%29.jpg) 2016 年 6 月 14 日版本，4014 × 5670 像素，SHA-1 `819ae4a3d3ebd58d21b2e9de2a4253f05888cd7d`。重用前请参阅其 PD-Art 说明。
- 人体：[MakeHuman 数据](https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data)，标记为 CC0。[ensemble/base](ensemble/base/) 中的文件原样复制，保留原始文件头。
- 天空、海面、海岸与道具全部由代码生成，本目录不含任何 AI 生成图像。Three.js r172 与 esbuild 0.25.12 均为 MIT 许可。

## 构建与检查

在仓库根目录执行：

```sh
npm ci
npm test -- birth-of-venus-opus5.5
npm run build -- birth-of-venus-opus5.5
```

构建依次生成 `index.html`、`immersion/venus.bin`、`venus-360.html` 和 `venus-ensemble.html`。`src/trace.py` 只在修改描点时使用，需要 Python 3、NumPy 和 OpenCV，构建不依赖它。

| 文件 | 作用 |
| --- | --- |
| `src/figures.json` | 22 人的关节描点、道具位置和所属深度层 |
| `src/trace.py` → `src/contours.js` | 分水岭分割与八组轮廓路径 |
| `src/relief.js` | 栅格化、距离场、骨架体积、层间延续与补色 |
| `src/frame.js` | 带蛋箭纹和莨苕叶的扫掠描金画框 |
| `src/viewer.js`、`page.html`、`gallery.css` | 相机、缩放、导览与展签界面 |
| `src/raster.js` | 浏览器与 Node 共用的多边形填充和精确欧氏距离变换 |
