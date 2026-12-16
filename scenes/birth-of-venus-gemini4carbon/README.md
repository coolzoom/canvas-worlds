# 《维纳斯的诞生》Carbon 对照版

本目录是对威廉·布格罗 1879 年《维纳斯的诞生》（*La Naissance de Vénus*，巴黎奥赛博物馆 RF 253）独立构建的三版离线 3D 场景，与 [birth-of-venus-gpt6.3a](../birth-of-venus-gpt6.3a/) 及 [birth-of-venus-gemini4neon](../birth-of-venus-gemini4neon/) 并列存放，方便三向对比。

阅读 [制作笔记](NOTES.md)，了解柱面 3D 无接缝层积云天空、奥赛沙龙「素描浮雕」体积检视、帕福斯圆顶爱神圣殿（Tholos）与圣白鸽、以及 22 人次表面散射油画肤质群像的实现与离线验收记录。

## 三版独立离线 HTML

| 版本 | 文件 | 特色说明 |
| --- | --- | --- |
| 第一版 · 奥赛沙龙互动浮雕 | [index.html](index.html) | 七层视差浮雕 + 「立体 / 素描浮雕 / 原画」三态切换 + 4 处细节导览 + 900% 缩放 |
| 第二版 · 360° 帕福斯单人海景 | [venus-360.html](venus-360.html) | 5 轮 Taubin 保体积平滑维纳斯雕塑 + 爱奥尼柱圆顶圣殿（Tholos）+ 圣白鸽 + 镜面爱琴海 |
| 第三版 · 22 人骨骼群像调姿 | [venus-ensemble.html](venus-ensemble.html) | 163 骨双四元数蒙皮 + 次表面散射油画肤质 + 香桃木花冠 / 珍珠发饰 / 婚神火炬 / 金弓箭 + 12 关节调姿 |

## 构建与检查

在 `canvas-worlds/` 根目录运行：

```sh
npm run list
npm test -- birth-of-venus-gemini4carbon
npm run build -- birth-of-venus-gemini4carbon
```
