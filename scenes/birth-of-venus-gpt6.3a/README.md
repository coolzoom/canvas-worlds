# 《维纳斯的诞生》互动浮雕

[下载离线包](https://github.com/coolzoom/canvas-worlds/releases/download/v0.1.0/canvas-worlds-birth-of-venus.zip)并解压，或从仓库根目录构建。三个页面位于同一文件夹。

[阅读完整制作笔记](NOTES.md)，了解高清原画的选取、七层浮雕、360° 海上场景、MakeHuman 骨骼与群像调姿，并查看侧面效果对比和可载入的姿势示例。

要查看全部人物、绕到侧面或调整关节，请打开海上群像 360° `venus-ensemble.html`，按 P 进入调姿。另有[群像操作说明](ensemble/README.md)与初版单人场景 `venus-360.html`。下文介绍浮雕版。

双击 `index.html` 即可离线观赏。页面已内嵌高清照片和 Three.js，可单独复制到其他电脑。立体模式需要支持 WebGL 2 的浏览器。若设备无法启用 WebGL 2，页面会保留原画查看、缩放与局部导览。

## 观赏

- 全画下拖动可改变视角，也可以点击「自动环视」。右下角的「景深」改变各层的间距。
- 双击、滚轮或双指开合可以缩放，最高 900%。放大后拖动平移，按住 Shift 拖动可转动视角。
- 点击圆形缩略图查看维纳斯、云中爱神或海螺号角。使用左右方向键切换，按 Esc 或「返回全画」退出。
- 「原画」显示高清照片。「立体」显示浮雕。按 R 回到正面，F 切换全屏。

## 图像与模型

[巴黎奥赛博物馆的馆藏记录](https://www.musee-orsay.fr/fr/oeuvres/naissance-de-venus-16649)将这件布面油画登记为威廉·布格罗 1879 年的《Naissance de Vénus》，原作高 300 厘米，宽 215 厘米，馆藏编号 RF 253。

[维基共享资源高清照片与权利说明](https://commons.wikimedia.org/wiki/File%3AWilliam-Adolphe_Bouguereau_%281825-1905%29_-_The_Birth_of_Venus_%281879%29.jpg)所列 2016 年 6 月 14 日版本保存在 `Bouguereau-1879.jpg`。图像为 4014 × 5670 像素，SHA-1 为 `819ae4a3d3ebd58d21b2e9de2a4253f05888cd7d`。页面保留这张照片的完整取景与比例。

立体版将照片投射到七组有起伏的网格上。每组的轮廓、前后距离与起伏均由单张图像推定。视角限于左右约 24°、上下约 13°。侧视时露出的狭窄区域由附近的纹理估算，极端视角可能有局部变形。请以「原画」为准核对笔触。

## 修改和构建

`src/contours.js` 保存手绘轮廓与表面起伏参数，以图像宽度为 1000 个单位。`src/relief.js` 生成网格和遮挡区域的颜色过渡，`src/frame.js` 生成装饰画框。`src/viewer.js` 处理渲染、视角和交互，`src/page.html` 与 `src/gallery.css` 定义展览界面。

保留作品目录的高清 JPG。从仓库根目录构建。

```sh
npm ci
npm test -- birth-of-venus-gpt6.3a
npm run build -- birth-of-venus-gpt6.3a
```

生成的 `index.html` 可直接打开，无需启动服务器。Three.js 的 MIT 许可证已随 HTML 一并保存。
