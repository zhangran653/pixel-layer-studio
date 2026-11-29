# 像素叠境

[English](README.md) · **简体中文**

[中文 README 在线阅读](https://pixel.bestranran.ren/readme-zh.html) · [English README online](https://pixel.bestranran.ren/readme-en.html) · [进入创作室](https://pixel.bestranran.ren/?lang=zh)

<!-- readme-body -->

像素叠境（Pixel Layer Studio）是一个可以捏人、换装、排动作的开源像素画工作室。转动下图中穿盘扣衫的人物，可以从正面一直看到背面。人物由一层层二维像素切片构成。转动时，程序把切片投影到 Canvas 2D 画布上，按深度画出彼此的遮挡。换一套衣服，同一个人仍然可以出演原来的动作。

![人物图鉴中的盘扣衫人物，旁边是按年龄、穿搭和系列筛选的形象卡片](assets/screenshots/preset-gallery-preview.webp)

## 从一个人物开始

1. **选形象。** 图鉴有 501 个可编辑预设，涵盖成人、儿童、幼儿和婴儿。选中「环绕冠辫与赭红盘扣对襟衫」，点「自定义人物」，就可以跟着下面的例子试。[打开这个人物的创作室](https://pixel.bestranran.ren/?lang=zh#view=people&actor=look_silkloom_weft&edit=custom)
2. **看轮廓，换衣装。** 在「头型与轮廓」转到侧面，调鼻底到上唇的距离、下巴前后与圆钝度。在「发型与衣装」可以逐件选衣服，也可以借另一位人物的整套穿搭。想多看几种可能，打开「随机设置」，锁住喜欢的发色和衣装，再点「比较四张脸」。[试试随机人物](https://pixel.bestranran.ren/?lang=zh#view=people&edit=random)
3. **临时试演。** 点「使用此人物」，再点「用此人物选动作」。从动作页返回会回到刚才的人物和页码。再试一套形象时，新形象替换当前预览。公共图鉴、搜索和选角列表始终只展示随项目发布的预设。

随机、自定义和导入的人物都只在当前页面里试用，**刷新或关闭就会清除**，包括正在试演动作或进行三维预览的人物。想保留或分享，请在刷新前点「下载 JSON」，以后用「导入 JSON」重新打开。网址可以用来分享内置预设。

<details>
<summary>查看创作室里的头型与轮廓</summary>

![同一位人物的头肩近景，右侧可以调整脸宽、头部前后径、面部起伏和鼻唇间距](assets/screenshots/studio-head-zh.webp)

</details>

## 让人物动起来，走进场景

| 将书递给搭档 | 亭中小憩 |
| --- | --- |
| ![成人弯下膝，把摊开的书递给面前的小孩。预览下方列出两位演员和书](assets/screenshots/studio-book-zh.webp) | ![凉亭外观，绿瓦屋顶下站着一名儿童，旁边有书桌、椅子和一棵开花的树](assets/screenshots/studio-pavilion-zh.webp) |
| 这段动作长 3.05 秒。拖到约 1.5 秒，转到 270°，可以看见两人的手在书边交接。换一位搭档，书仍随动作配备。[试演递书](https://pixel.bestranran.ren/?lang=zh#view=actions&actor=look_silkloom_weft&partner=look_artclub_clay&action=lend-book) | 转动凉亭，观察屋顶、柱子和人物怎么互相遮挡。点「内部」收起屋顶和前排柱子，就能看到桌面上的书与盆栽。[打开凉亭](https://pixel.bestranran.ren/?lang=zh#view=world&scene=pavilion) |

<details>
<summary>从同一角度看凉亭内部</summary>

![同一机位切换到内部后，石质地台上的人物、椅子和桌面的书与盆栽清晰可见](assets/screenshots/studio-pavilion-inside-zh.webp)

</details>

动作库收录 506 段独立短动作，单段最长 10 秒，可以连续编排或循环播放。日常动作包括打字、喝水和抱宝宝，运动包括网球、游泳和滑雪。世界库有 93 件可单独查看的物品和 10 个预设场景。[浏览运动](https://pixel.bestranran.ren/?lang=zh#view=actions&domain=sport) · [浏览世界](https://pixel.bestranran.ren/?lang=zh#view=world)

## 一句话生成像素动画

在 Codex 项目里安装 Skill 后，可以直接说 **「用 $pixel-layer-studio 做一段循环像素动画，让穿橘红运动衫的球手先正手回球，再做网前截击。」** Skill 会选演员、配球拍和球，输出 GIF 和可编辑的编排文件。下载包内置素材库和渲染器，装有 Node.js 22 或以上版本就能离线运行。[下载 Skill](skills/pixel-layer-studio.zip) · [播放这段 4.35 秒的成片](assets/examples/tennis.gif) · [查看示例编排](assets/examples/tennis.cast.json)

## 在自己的项目里使用

人物模型在 `src/characters/`，服装和发型在 `src/wardrobe/`，动作在 `src/motion/`，道具与场景在 `src/world/`。创作室界面和三维预览分别在 `src/studio/`、`src/three/`。HTML 入口保留在根目录。本指南的截图在 `assets/screenshots/`，历次造型对照在 `studies/`。

在仓库根目录运行以下命令，即可在本机打开完整工作室和 Three.js 预览。直接打开 `index.html` 也可以使用二维创作室。

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

[本机创作室](http://127.0.0.1:8000/?lang=zh) · [Three.js 人物适配器](src/three/pine-three.mjs)

使用 Docker 时，在同一目录运行 `docker compose up --build -d`，然后打开[本机 8080 端口](http://127.0.0.1:8080/)。

命令行和网页共用一套预设。在 Node.js 22 或更新版本中运行下面两行，就能把上图的两位演员和递书动作导出成可移植的编排，并检查它能否播放。

```sh
node skills/pixel-layer-studio/scripts/presets.cjs compose --actor look_silkloom_weft --partner look_artclub_clay --actions lend-book > lend-book.json
node skills/pixel-layer-studio/scripts/presets.cjs check lend-book.json
```

人物配方记录部件、颜色和造型参数，每个动作声明需要哪些演员和道具。在已加载工作室脚本的网页里，可以取出这两位演员在第 1.5 秒的姿态。

```js
const plan = PinePresets.compose('look_silkloom_weft', ['lend-book'], undefined, 'look_artclub_clay')
const [adult, child] = plan.sample(1.5)
```

项目附带的 Codex Skill 可以检索预设、派生新形象或添加短动作。[Skill 中文指南](skills/pixel-layer-studio/guide.zh-CN.md) · [下载 Skill](skills/pixel-layer-studio.zip) · [人物 JSON 格式](schemas/character-v1.schema.json) · [编排 JSON 格式](schemas/cast-v1.schema.json) · [场景规范](docs/world-standard.md)

## 许可

原创代码、人物、动作、场景物件与 Skill 均采用 MIT 许可证，使用或分发时请保留版权与许可声明。随附的 Three.js 和 gifenc 1.0.3 编码器都保留了原作者的 MIT 声明。[MIT 原文](LICENSE) · [中文译文](LICENSE.zh-CN.md) · [Three.js 许可证](vendor/three-r187/LICENSE) · [GIF 编码器许可](skills/pixel-layer-studio/scripts/vendor/gifenc-1.0.3/LICENSE.md)
