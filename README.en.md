<div align="center">

# Canvas Worlds

Walk into a painting. Look back at the frame.

[简体中文](README.md) · **English**　/　[Download offline](https://github.com/coolzoom/canvas-worlds/releases/download/v0.1.0/canvas-worlds-birth-of-venus.zip)　/　[Making of](scenes/birth-of-venus-gpt6.3a/NOTES.md)　/　[Add a scene](CONTRIBUTING.md)

[![Venus stands on a shell at dawn, surrounded by figures above and below the horizon.](scenes/birth-of-venus-gpt6.3a/ensemble/preview.png)](https://github.com/coolzoom/canvas-worlds/releases/tag/v0.1.0)

</div>

**Canvas Worlds** is an open collection of classical paintings reimagined as interactive 3D scenes. Study brushwork in the original image, then walk around the figures to explore an imagined space beyond the frame. Each scene documents what came from the painting and what was invented.

## Collection

| Work | Artist | Views | Resources |
| --- | --- | --- | --- |
| [The Birth of Venus](scenes/birth-of-venus-gpt6.3a/) | William-Adolphe Bouguereau, 1879 | Relief · 360° sculpture · 22 figures | [Notes in Chinese](scenes/birth-of-venus-gpt6.3a/NOTES.md) · [Source](scenes/birth-of-venus-gpt6.3a/ensemble/) · [Offline ZIP](https://github.com/coolzoom/canvas-worlds/releases/download/v0.1.0/canvas-worlds-birth-of-venus.zip) |

### First visit · The Birth of Venus

[Download and extract the ZIP](https://github.com/coolzoom/canvas-worlds/releases/download/v0.1.0/canvas-worlds-birth-of-venus.zip). Keep the files together and open **`venus-ensemble.html`** in a WebGL 2 browser. The scene works offline. The current controls are in Chinese. The painting and scenes include classical artistic nudity.

| Relief | 360° seascape | Pose editor |
| :---: | :---: | :---: |
| ![Original painting in its frame](scenes/birth-of-venus-gpt6.3a/preview.png) | ![The first 360° scene](scenes/birth-of-venus-gpt6.3a/immersion/preview.png) | ![Skeleton and pose controls](scenes/birth-of-venus-gpt6.3a/ensemble/pose.png) |
| `index.html` | `venus-360.html` | `venus-ensemble.html` |
| Compare the original with seven depth layers | Explore the shell, ship and temple | Inspect each figure and export a pose or PNG |

In the ensemble, press **3** to see Venus in profile, **4** to look back through the group and **9** to compare the scene with the original painting in the gallery.

- **Orbit** by dragging. Scroll or pinch to zoom. Space toggles automatic rotation.
- **Walk** with **M** and WASD. Q / E change elevation. **R** returns to the start.
- **Pose** with **P**. Choose a figure and a joint. Use 单人环绕 to isolate a figure and 显示骨架 to show the skeleton. 保存画面 exports a clean PNG. 保存姿势 exports all joint offsets to JSON. 载入姿势 loads a [saved pose](scenes/birth-of-venus-gpt6.3a/notes/pose-example.json).
- **VR** offers a split-screen preview. Immersive WebXR needs a compatible browser in a secure context. Physical headset tracking and controls have yet to be tested.

## Build from source

Use Node.js 20 or later. Each page embeds its code and assets for offline viewing.

```sh
git clone https://github.com/coolzoom/canvas-worlds.git
cd canvas-worlds
npm ci
npm run list
npm test
npm run build
```

Open `scenes/birth-of-venus-gpt6.3a/venus-ensemble.html`. To build one scene, use `npm run build -- birth-of-venus-gpt6.3a`.

## Add a painting

Each work has its own folder under `scenes/`. A [scene manifest](scenes/birth-of-venus-gpt6.3a/scene.json) lists the build steps, checks and output pages. See the [contribution guide](CONTRIBUTING.md) for a template.

## Credits and license

Original code and documentation are available under the [MIT license](LICENSE). The first scene uses Three.js, MakeHuman assets and ImageGen sky textures. See [sources and credits](THIRD_PARTY.md) for the artwork, assets and their respective terms.
