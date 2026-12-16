# 维纳斯的诞生 · 海上群像

[下载离线包](https://github.com/coolzoom/canvas-worlds/releases/download/v0.1.0/canvas-worlds-birth-of-venus.zip)并解压，或从仓库根目录构建。三个页面位于同一文件夹。

打开 `venus-ensemble.html`。所有模型、三维程序和画廊原画均嵌入页面，普通浏览无需联网。浏览器需要支持 WebGL 2。为便于比较，另保留了原画浮雕 `index.html`和早期单人场景 `venus-360.html`。

## 从侧面检查造型

1. 按 **3** 看女神侧影，按 **4** 看群像背面，按 **1** 回到正面。按 **9** 可在海上画廊对照原画。其余数字键可浏览女神、云中行列、海螺与花冠、船和神殿。
2. 按 **P** 或点右上角的人形图标打开「人物调姿」。选择人物后点「单人环绕」，可以隐藏其他人物。拖动改变角度，滚轮或双指改变距离，空格自动旋转。左下角箭头在单人模式中切换人物。
3. 点「显示骨架」看主要关节。选头部、上身、左右肩肘腕髋膝中的一个，用三个滑杆调整相对于初始姿势的角度。左右以角色自身为准。点「复原此人」仅重置选中的角色。
4. 「保存画面」导出当前视角的 PNG，自动隐藏界面和骨架。「保存姿势」将 22 人的关节微调量一起存为 JSON 文件。「载入姿势」会替换全组当前角度。刷新网页会回到初始姿势。
5. 点「回到群像」或按 **R** 返回起点。**M** 切换环绕与漫游。用 WASD 移动，Q、E 升降。**H** 隐藏界面。双眼分屏可本地预览，实体头显需在支持 WebXR 的浏览器和安全环境下打开。未在实体头显上验收。

## 造型和来源

- 参考布格罗 1879 年的[《维纳斯的诞生》](https://www.musee-orsay.fr/fr/oeuvres/naissance-de-venus-16649)，采用[维基共享资源高清原图](https://commons.wikimedia.org/wiki/File%3AWilliam-Adolphe_Bouguereau_%281825-1905%29_-_The_Birth_of_Venus_%281879%29.jpg)。围绕维纳斯排布左右及前景的 6 位成人、海豚旁的两位小爱神和天空中 13 位有翼小爱神。天空与海豚旁的人物数量参照 [DailyArt 对画中群像的分析](https://www.dailyartmagazine.com/birth-of-venus-by-bouguereau/)。界面中的分组称呼便于定位。
- [MakeHuman 官方数据](https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data)提供基础网格、体型目标、[默认骨骼](https://github.com/makehumancommunity/makehuman/blob/master/makehuman/data/rigs/default.mhskel)和[蒙皮权重](https://github.com/makehumancommunity/makehuman/blob/master/makehuman/data/rigs/default_weights.mhw)。原文件保存在 base 目录，随附的文件头标为 CC0，署名和版本信息保留。渲染引擎为 Three.js r172。天空创作和场景来源见[原场景说明](../immersion/README.md)。
- 每人使用 163 根骨骼的层级关系，基于三套体型分别定姿。面板开放 12 个主要关节。使用双四元数蒙皮处理旋转，维纳斯网格再经一次 Catmull-Clark 细分。人物材质采用彩绘雕塑风格，海面和天空的构图依三维观察需要重新安排。小爱神配有短袍和羽翼。
- 原作没有提供侧面或背面的实测信息。人物五官、发束、衣褶、背面和被遮住的动作均为创作。角色之间及配饰没有布料或碰撞解算，较大调姿可能引起穿插。环境遮蔽按初始姿势烘焙。

## 开发和验证

在项目根目录安装 package.json 声明的依赖，再运行以下命令。

```sh
npm ci
npm test -- birth-of-venus-gpt6.3a
npm run build -- birth-of-venus-gpt6.3a
```

检查脚本验证人数、骨长、网格索引、关节联动及复原结果。构建脚本打包基础体型与权重，并对群像烘焙环境遮蔽。输出仅写入 venus-ensemble.html。

- poses.js 定义 22 个姿势与空间位置。rig.js 负责骨骼变换、蒙皮与细分。
- atelier.js 与 sea-life.js 定义人物材质、发型、羽翼、饰物、海螺、海豚及缰绳。
- editor.js、main.js 和 world.js 管理调姿、文件导入导出、镜头、WebXR 与场景。共享的海天、贝壳和建筑代码位于 immersion 目录。
