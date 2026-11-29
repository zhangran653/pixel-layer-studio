# 松溪像素世界 · Pine Pixel World

用二维像素切片搭建可 360° 环视的人物与小世界。网站展示项目自带的预设，搜索、试演和镜头调整都在当前页面内完成。可分享的链接只携带预设 ID。人物、动作、物件、工具和 Skill 均使用 MIT 许可证。

![人物图鉴中的全身预览与人物卡片](preset-gallery-preview.webp)

## 打开图鉴

直接用浏览器打开仓库里的 `index.html`，或在仓库根目录运行静态服务。

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

- **人物**按年龄、时代、系列、服装、发型和配件搜索与翻页。选中人物后可切换全身和头像，或点「用此人物选动作」。[人物图鉴](http://127.0.0.1:8000/index.html#view=people)
- **动作**支持按大类、细类、人数和关键词筛选。可先挑动作再换演员，也可锁定某个人物查看兼容动作。双人动作按角色匹配搭档，道具标签可直接打开物件。体育运动包含网球正手和截击、自由泳和蛙泳、双杖滑行和换刃转弯。[体育运动](http://127.0.0.1:8000/index.html#view=actions&domain=sport) · [从婴儿一方试演抱起轻摇](http://127.0.0.1:8000/index.html#view=actions&actor=look_workshop_baby&action=cradle&scope=actor)
- **世界**可在场景与物件之间切换，拖动环视、播放、检查建筑内部。场景默认使用精细切片，可切换标准精度。[世界图鉴](http://127.0.0.1:8000/index.html#view=world) · [亭中小憩](http://127.0.0.1:8000/index.html#view=world&scene=pavilion)
- **Skills**提供松溪 Codex Skill、可直接尝试的请求和安装包。在检出本仓库的项目里，Skill 也可通过项目的 `.agents/skills/` 发现。[Skills 页面](http://127.0.0.1:8000/index.html#view=skills) · [Skill 源码](skills/pine-pixel-world/SKILL.md) · [下载 ZIP](skills/pine-pixel-world.zip)

## 组合与新增

`PinePresets.people` 和 `PinePresets.scenes` 提供公开的人物、场景配方。`PineMotion.actions` 和 `PineWorld.items` 分别提供动作与器材。下面的编排会自动配上球拍和球。

```js
const plan = PinePresets.compose('look_court_club', ['tennis-forehand', 'tennis-volley'])
const actors = plan.sample(1.2)
const scenery = plan.scenery(1.2)
```

用 Skill 随附的命令可生成带人物配方的动作谱文件。脚本使用 Node 22 或更新版本，直接读取当前项目的预设注册表。

```sh
node skills/pine-pixel-world/scripts/presets.cjs compose --actor look_workshop_baby --partner look_workshop_mother --actions cradle,peekaboo --scene garden > family-garden.json
node skills/pine-pixel-world/scripts/presets.cjs check family-garden.json
```

从一个现有人物变更服饰或颜色，再调用 `PinePresets.addPerson(recipe)` 即可发布新形象。用 `PineMotion.registerAction`、`PineWorld.register` 和 `PinePresets.addScene` 注册新的动作、物件和场景。可参考随项目发布的球员、泳道及其短动作。[预设集](preset-collection.js) · [运动实现](sport-clips.js) · [角色格式](character-v1.schema.json) · [编排格式](cast-v1.schema.json) · [场景规范](world-standard.md)

## 验证与开发记录

```sh
node tests/check-presets.cjs
node check-motion.cjs
node tests/check-world.cjs
node check-appearance.cjs
```

浏览器测试会启动 Chrome，可用 `CHROME_BIN` 指定可执行文件。[人物造型与原始编辑器开发记录](DEVELOPMENT-HISTORY.md) · [Three.js 适配器](pine-three.mjs) · [MIT 许可](LICENSE)
