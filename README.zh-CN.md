# 像素叠境 · Pixel Layer Studio

[English](README.md) · [简体中文](README.zh-CN.md) · [打开中文版](https://pixel.bestranran.ren/?lang=zh)

用多层二维像素切片搭建可以 360° 环视的人物。从 501 套形象中选一套，或随机生成一个新人物，换装、捏脸、试演动作，也可以带进 Three.js 场景。

![图鉴中的人物全身预览和穿搭卡片](preset-gallery-preview.webp)

## 创作并保存人物

1. 打开「人物」，选一个预设点「自定义人物」，也可以直接点「随机人物」。
   [打开自定义人物](https://pixel.bestranran.ren/?lang=zh#view=people&edit=custom) · [随机一个人物](https://pixel.bestranran.ren/?lang=zh#view=people&edit=random)
2. 调整体型、五官、发型、衣装、配饰和颜色。在头像与全身之间切换，转动人物观察侧面。
3. 点「使用此人物」，再点「用此人物选动作」。双人动作会匹配搭档，器材和场景设施随动作配备。
4. 点「下载 JSON」保存可编辑的人物配方。在另一台设备上用「导入 JSON」即可继续。文件带有素材包版本、用到的外部部件和 MIT 声明。

创作室提供 33 项形体参数，支持分龄比例的配方还可以调整 4 项比例。衣橱包含 66 套完整穿搭，15 类配饰共有 135 个选项。「随机设置」支持锁定体型、肤色、头发和衣装，指定年龄、画风与种子，单独随机五官或比较四张候选脸。

编辑在浏览器内完成。下载文件可以长期保存人物。自定义人物链接也把当前选角所需的配方放在网址的井号之后，发给别人即可还原。右上角的语言菜单可切换中英文，并保留所选人物和筛选条件。

## 浏览图鉴

- **人物**支持按年龄、时代、系列、服装、发型、配饰、季节等组合筛选。从动作页返回时可以接着看之前的人物和页码。[人物库](https://pixel.bestranran.ren/?lang=zh#view=people)
- **动作**收录 506 段短动作，涵盖起居、运动、职业、奇幻与亲子。可重新选角、替换搭档、查看关联道具。[体育运动](https://pixel.bestranran.ren/?lang=zh#view=actions&domain=sport) · [以宝宝身份试演抱起轻摇](https://pixel.bestranran.ren/?lang=zh#view=actions&actor=look_workshop_baby&action=cradle&scope=actor)
- **世界**收录 10 个场景、93 件物品，可以环视、进入凉亭、上楼梯，也能单独查看一个物件。[世界图鉴](https://pixel.bestranran.ren/?lang=zh#view=world) · [亭中小憩](https://pixel.bestranran.ren/?lang=zh#view=world&scene=pavilion)
- **Skills**提供 Codex Skill 和命令行工具，支持组合、修改和新增预设。在本项目中可通过 `.agents/skills/` 发现。[中文指南](skills/pixel-layer-studio/guide.zh-CN.md) · [下载 ZIP](https://pixel.bestranran.ren/skills/pixel-layer-studio.zip)

## 本地运行

直接打开仓库里的 `index.html` 即可使用二维创作室。要使用 Three.js 预览，可在仓库根目录启动 HTTP 服务。

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

打开[中文版](http://127.0.0.1:8000/?lang=zh)或[英文版](http://127.0.0.1:8000/?lang=en)。默认跟随浏览器首选的受支持语言。网站无需账号或数据库。

使用 Docker 时运行 `docker compose up --build -d`，打开[本机 8080 端口](http://127.0.0.1:8080/)。`PIXEL_BIND` 和 `PIXEL_PORT` 可指定供 HTTPS 反向代理访问的监听地址和端口。

## 组合与扩展

```js
const plan = PinePresets.compose('look_court_club', ['tennis-forehand', 'tennis-volley'])
const actors = plan.sample(1.2)
const scenery = plan.scenery(1.2)
```

```sh
node skills/pixel-layer-studio/scripts/presets.cjs list actions 网球 --lang zh
node skills/pixel-layer-studio/scripts/presets.cjs compose --actor look_workshop_baby --partner look_workshop_mother --actions cradle,peekaboo --scene garden > family-garden.json
node skills/pixel-layer-studio/scripts/presets.cjs check family-garden.json
```

命令行需要 Node 22 或更新版本。人物、动作、物件和场景分别通过 `PinePresets.addPerson`、`PineMotion.registerAction`、`PineWorld.register` 和 `PinePresets.addScene` 注册。`Pine*` 接口及 `pine-character`、`pine-cast` 文件标识继续支持早期配方。[预设示例](preset-collection.js) · [人物格式](character-v1.schema.json) · [编排格式](cast-v1.schema.json) · [世界规范](world-standard.md) · [Three.js 适配器](pine-three.mjs)

## 验证与许可

```sh
node tests/check-presets.cjs
node check-motion.cjs
node tests/check-world.cjs
node check-appearance.cjs
python3 tools/pack-skill.py --check
```

可设置 `CHROME_BIN` 指定浏览器测试所用的 Chrome。[开发记录](DEVELOPMENT-HISTORY.md)

原创代码、人物、动作、场景物件、工具和 Skill 统一采用 MIT 许可证。再分发时请保留版权和许可声明。内置 Three.js 文件附有原作者的 MIT 声明。[MIT 许可证原文](LICENSE) · [中文译文](LICENSE.zh-CN.md) · [Three.js 许可证](vendor/three-r187/LICENSE)
