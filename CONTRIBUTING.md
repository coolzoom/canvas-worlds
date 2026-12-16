# Adding a scene · 新增场景

Each artwork lives in its own folder under `scenes/`. A relief, a 360° view and a pose editor for the same painting can share that folder. The repository discovers scene folders automatically.

每件作品使用独立的英文短名目录。同一幅画的不同观察方式可以共用素材。构建脚本会自动发现新目录。

## 1. Create a folder · 建立目录

```text
scenes/<slug>/
  README.md
  scene.json
  preview.png
  build.mjs
  check.mjs
  src/
```

Choose a stable lowercase slug such as `artist-work-title`. Add the following metadata with the actual names, year and filenames. The first page in `pages` opens as the recommended entry.

将下方示例替换为实际作品信息，`pages` 首项是建议的入口页。脚本和文件名均相对于作品目录。

```json
{
  "title": "Work title",
  "titleZh": "作品名",
  "artist": "Artist name",
  "year": 1880,
  "preview": "preview.png",
  "build": ["build.mjs"],
  "check": ["check.mjs"],
  "pages": ["scene.html"]
}
```

## 2. Build and verify · 构建与验证

Run from the repository root, replacing `artist-work-title` with the folder name. Node runs each listed script in order with the scene folder as its working directory. A failing check should exit with a nonzero status.

在仓库根目录执行以下命令，把示例短名换成新目录名。构建与检查脚本会按清单顺序运行，工作目录为当前作品目录。检查失败时请让脚本返回非零退出码。

```sh
npm ci
npm run list
npm test -- artist-work-title
npm run build -- artist-work-title
```

## 3. Prepare the entry · 发布前检查

- Record the museum or collection link, file provenance and reuse terms in [THIRD_PARTY.md](THIRD_PARTY.md). Document inferred details and generated assets in the scene notes. 记录原作、素材来源、授权和推演范围。
- Open the built files offline and check front, side, rear and touch layouts where applicable. Label untested hardware features. 离线试用并注明未实测的硬件功能。
- Add the work to [中文目录](README.md) and [English catalog](README.en.md). Include a preview and controls. 补充双语目录、预览图与操作说明。
- Track source files and redistributable assets. Ignore generated pages and caches in [the root ignore file](.gitignore). Put large offline bundles in Releases. 提交源码与可分发素材，通过 Releases 提供离线包。

The first scene's [manifest](scenes/birth-of-venus-gpt6.3a/scene.json) and [notes](scenes/birth-of-venus-gpt6.3a/NOTES.md) show how multiple views can share one source image.
