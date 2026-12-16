# 维纳斯的诞生 · 海上幻境

[下载离线包](https://github.com/coolzoom/canvas-worlds/releases/download/v0.1.0/canvas-worlds-birth-of-venus.zip)并解压，或从仓库根目录构建。三个页面位于同一文件夹。

打开上一级的 **`venus-360.html`** 即可体验。单页内嵌 Three.js、完整油画、天空素材和女神网格，浏览器需要支持 WebGL 2。单独复制新页面也能运行。若要使用指南中的「打开原作浮雕版」链接，请把原版  `index.html` 放在同一文件夹。

## 在海面上移动

- **环绕**下拖动，可在不同高度绕行一整周。滚轮、双指开合和加减键调整距离。点击「自动环游」或按空格键，开始或暂停连续绕行。
- **漫游**下拖动转头，W、A、S、D 前后左右移动，Q 下降，E 升高，按住 Shift 加速。触屏使用左下角摇杆。手机浏览时建议横屏。
- 左下角箭头或数字键 1 至 5 切换到海上初诞、回望女神、远海风帆、神殿晨光、海上画廊。第 5 个位置可对照完整油画。
- M 切换模式，R 回到起点，H 隐藏界面，F 切换全屏。右上角的声音按钮开启或关闭程序合成的海浪声。
- 允许在雕像与近岸之间漫游。移动范围有限，远岛神殿仅作外景观赏。

## VR 观看

点击「进入 VR」检查浏览器与设备。如果使用头显，请在支持 [WebXR 的浏览器](https://developer.mozilla.org/en-US/docs/Web/API/XRSystem/requestSession)中通过 HTTPS 打开页面，按提示允许会话。进入后可转头，使用手柄扳机跳至下一处景观，左摇杆平移。为控制渲染负担，头显会话中水面使用天空反射，桌面版还会实时计算建筑与人物倒影。

普通浏览器可选择「开启双眼分屏」预览左右眼视差。分屏不带特定头显的镜片畸变补偿或追踪。已在桌面 Chrome 上测试普通视图、触屏尺寸布局、分屏和头显不可用时的提示。没有用实体头显验证追踪、帧率和控制器。

## 创作与来源

构图参考威廉·布格罗 1879 年的[《维纳斯的诞生》](https://www.musee-orsay.fr/fr/oeuvres/naissance-de-venus-16649)，画作图像来自[维基共享资源](https://commons.wikimedia.org/wiki/File%3AWilliam-Adolphe_Bouguereau_%281825-1905%29_-_The_Birth_of_Venus_%281879%29.jpg)。原画全图悬挂于海上画廊。

女神围绕原画姿态重新建模。正面投射原画，侧背按想象塑造并以浅色雕塑材质过渡。海面、贝壳、发束、船只、岩岸、建筑、飞鸟和花瓣均由几何体构成。云中小爱神以原画局部融入天幕。其余群像保留在完整油画和浮雕版中。新场景采用神话题材的古典建筑意象，未按考古资料还原某处历史遗址。

[dawn.png](dawn.png) 与 [west.png](west.png) 由内置 ImageGen 工具创作，渲染器将两幅画融合到全景天幕。[完整提示词](sky-prompt.txt)依次对应晨光和背光天空。

## 修改与重新打包

在仓库根目录执行以下命令。仅浏览成品无需安装依赖。

```sh
npm ci
npm test -- birth-of-venus-gpt6.3a
npm run build -- birth-of-venus-gpt6.3a
```

- `sculpt.mjs` 使用断面、体积场和 Marching Cubes 生成 `venus.bin`，包含 87,380 个顶点和 174,760 个三角面。
- `art.js` 控制油画投影、发束与贝壳。`sea.js` 控制天幕、波面、镜像相机与泡沫。
- `air.js` 控制空中细节与飘落的花瓣。`coast.js` 包含岛屿、神殿、船和海上画廊。
- `main.js` 负责交互、声音、WebXR 与分屏。`world.js` 负责场景和材质初始化。
- `build.mjs` 只生成 `venus-360.html`，不会写入原版 `index.html`。
