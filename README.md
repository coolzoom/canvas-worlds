<div align="center">

# Canvas Worlds · 画境漫游

把古典绘画做成可以走进去的三维场景。

**简体中文** · [English](README.en.md)　／　[下载离线版](https://github.com/coolzoom/canvas-worlds/releases/download/v0.1.0/canvas-worlds-birth-of-venus.zip)　／　[制作笔记](scenes/birth-of-venus-gpt6.3a/NOTES.md)　／　[新增作品](CONTRIBUTING.md)

[![《维纳斯的诞生》三维群像。维纳斯站在贝壳上，海神吹响海螺，空中的小爱神围成弧线。](scenes/birth-of-venus-gpt6.3a/ensemble/preview.png)](https://github.com/coolzoom/canvas-worlds/releases/tag/v0.1.0)

</div>

**Canvas Worlds** 是一个持续扩展的开源 3D 画廊。每件作品都从一张画开始。你可以停在画框前观察笔触，也可以绕到人物身后，看看画布之外的世界。画中没有交代的空间、光线与姿势来自艺术推演。

## 作品目录

[70 幅作品进度表](PROGRESS.md) · [画廊构建和调姿说明](collection/README.md) · [图版来源](collection/catalog.json)

画廊包含布格罗原场景和 69 件彩绘雕塑习作。每件习作都按人物记录姿势和衣着，07 和 58 为象征性构图。下方离线包仅包含首发版《维纳斯的诞生》。

| 作品 | 艺术家 | 体验 | 资料 |
| --- | --- | --- | --- |
| [维纳斯的诞生](scenes/birth-of-venus-gpt6.3a/) | 威廉·布格罗，1879 | 互动浮雕 · 单人环绕 · 22 人群像 | [过程](scenes/birth-of-venus-gpt6.3a/NOTES.md) · [源码](scenes/birth-of-venus-gpt6.3a/ensemble/) · [离线包](https://github.com/coolzoom/canvas-worlds/releases/download/v0.1.0/canvas-worlds-birth-of-venus.zip) |

### 第一件作品 · 维纳斯的诞生

[下载 ZIP](https://github.com/coolzoom/canvas-worlds/releases/download/v0.1.0/canvas-worlds-birth-of-venus.zip) 后解压，保留文件在同一目录，用支持 WebGL 2 的浏览器打开 **`venus-ensemble.html`**。普通浏览无需安装软件或联网。原画与三维作品含古典艺术人体表现。

| 原作与浮雕 | 360° 海上幻境 | 骨骼与调姿 |
| :---: | :---: | :---: |
| [![画框中的原画](scenes/birth-of-venus-gpt6.3a/preview.png)](scenes/birth-of-venus-gpt6.3a/README.md) | [![海面上的单人场景](scenes/birth-of-venus-gpt6.3a/immersion/preview.png)](scenes/birth-of-venus-gpt6.3a/immersion/README.md) | [![显示骨架与调姿面板](scenes/birth-of-venus-gpt6.3a/ensemble/pose.png)](scenes/birth-of-venus-gpt6.3a/ensemble/README.md) |
| `index.html` | `venus-360.html` | `venus-ensemble.html` |
| 放大高清原画，观察七层浮雕的视差 | 绕过贝壳，远眺神殿与帆船 | 逐人观察、调整关节、导出 PNG 和姿势文件 |

**建议的第一趟漫游**　按 **3** 看女神侧影，按 **4** 绕到群像背后，按 **9** 回到海上画廊对照原画。想看看肩膀怎样带动整条手臂，可以按 **P** 打开「人物调姿」，选择「单人环绕」和「显示骨架」，再转动肩关节。

- **环绕**　拖动旋转，滚轮或双指调整距离，空格自动环游。
- **漫游**　按 **M** 切换，WASD 移动，Q / E 升降，**R** 回到起点。
- **创作**　按 **P** 调整 12 个主要部位。用「保存画面」导出无界面的 PNG，用「保存姿势」记录全组关节角度。[试用示例姿势](scenes/birth-of-venus-gpt6.3a/notes/pose-example.json)
- **VR**　支持双眼分屏预览。头显模式需使用支持 WebXR 的浏览器和安全上下文，尚未通过实体头显测试。

## 从源码运行

构建整套画廊使用 Node.js 22.12 或更高版本、Python 3、curl 和 macOS 的 sips。恢复脚本按清单下载约 582 MB 图版，逐份校验 SHA-256，再生成浏览纹理。首次下载需要联网。

```sh
git clone https://github.com/coolzoom/canvas-worlds.git
cd canvas-worlds
npm ci
python3 collection/restore.py
npm run build -- birth-of-venus-gpt6.3a
node collection/run.mjs check
node collection/run.mjs build
```

打开 `collection/gallery.html` 浏览画廊，打开 `collection/progress.html` 查看进度。只构建布格罗版时，在 `npm ci` 后运行 `npm run build -- birth-of-venus-gpt6.3a`，然后打开 `scenes/birth-of-venus-gpt6.3a/venus-ensemble.html`。

## 增加一件作品

每幅画在 `scenes/<作品短名>/` 下维护自己的素材、预览、源码和制作笔记。根目录脚本会自动发现 [scene.json](scenes/birth-of-venus-gpt6.3a/scene.json) 中登记的构建和检查步骤。可从[新增场景指南](CONTRIBUTING.md)开始。

## 来源与许可

项目原创代码和文档采用 [MIT 许可](LICENSE)。首件作品使用 Three.js、MakeHuman 人体数据和 ImageGen 天空纹理。原画照片及第三方素材各有来源和使用说明，详见[素材与署名](THIRD_PARTY.md)。
