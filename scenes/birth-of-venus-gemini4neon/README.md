# 《维纳斯的诞生》V2 重制对照版

本目录是对威廉·布格罗 1879 年《维纳斯的诞生》（*La Naissance de Vénus*，巴黎奥赛博物馆 RF 253）按原方法独立重制的三版离线 3D 体验，保留原目录 [birth-of-venus-gpt6.3a](../birth-of-venus-gpt6.3a/) 不变，方便左右并排对比。

阅读 [制作笔记与对比说明](NOTES.md)，查看三版架构、程序化全景油画天空、次表面散射皮肤着色、巨贝与群像造型以及视觉检验迭代记录。

## 三个独立离线版本

所有页面均已将 4014 × 5670 高清原画、Three.js r172、着色器、网格与天空纹理打包为单文件 HTML，双击即可离线打开（立体模式需支持 WebGL 2）。

| 版本 | 文件 | 说明 |
| --- | --- | --- |
| 第一版 · 互动浮雕展厅 | [index.html](index.html) | 七层视差浮雕 + 金字塔遮挡修补 + 展厅侧光高光开关 + 4 处细节导览 + 900% 缩放 |
| 第二版 · 360° 单人海上幻境 | [venus-360.html](venus-360.html) | 体积保真平滑的 Marching Cubes 雕塑 + 正面投影到暖肤雕塑过渡 + 爱琴海镜面反射 |
| 第三版 · 22 人骨骼群像调姿 | [venus-ensemble.html](venus-ensemble.html) | 163 骨双四元数蒙皮 + 次表面散射油画肤质 + 32 向环境遮蔽 + 12 关节交互调姿与导出 |

## 常用操作

- **浮雕页（`index.html`）**：拖动倾斜视角（±24° / ±13°），滚轮或双指放大至 900%，按 `1`–`4` 切换四处细节导览，按 `R` 复位、`F` 全屏、空格自动环视。
- **360° 群像页（`venus-ensemble.html`）**：按 `1`–`9` 浏览九大视点（`3` 侧影、`4` 回望、`9` 海上画廊对照原画），按 `P` 打开「人物调姿」（支持单人环绕、骨架显示、PNG 截图与 JSON 姿势读写，兼容 [示例姿势](notes/pose-example.json)），按 `M` 切换环绕 / 漫游（WASD + Q/E）。

## 构建与检查

在 `canvas-worlds/` 仓库根目录运行：

```sh
npm run list
npm test -- birth-of-venus-gemini4neon
npm run build -- birth-of-venus-gemini4neon
```

也可在本目录单独运行 `node build.mjs`、`node immersion/sculpt.mjs && node immersion/build.mjs`、`node ensemble/check.mjs && node ensemble/build.mjs`。
