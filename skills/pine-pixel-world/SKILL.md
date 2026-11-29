---
name: pine-pixel-world
description: 在松溪像素世界项目中查找和组合已有像素人物、动作、道具与场景，修改造型或表演，并按项目接口制作可复用的新预设。适用于 Pine Pixel World 的二维切片、动作谱和分龄选角。
license: MIT
---

# 松溪像素世界

在包含 `preset-collection.js` 的源码目录工作。若用户在另一个项目中使用，使用其已有松溪检出目录，或从[项目源码](https://github.com/zhangran653/pine-pixel-world)取得运行库。用 Node 22 或以上运行本 Skill 目录内的 `scripts/presets.cjs`。可以通过 `--root` 指向源码目录。命令输出普通 JSON，按用户的目标放进工作文件。

## 选角和编排

用 `list people 儿童`、`list actions 网球 --actor look_court_club`、`list items` 和 `list scenes` 查真实 ID。`inspect actions cradle` 可查看所需角色和器材。人物可以出现在双人动作的任一位置，不能推断所选人物总是第一位。

从仓库根目录组合一个亲子场景并验证。若 Skill 安装在其他位置，把脚本路径换成所安装的路径。

```sh
node skills/pine-pixel-world/scripts/presets.cjs compose --actor look_workshop_baby --partner look_workshop_mother --actions cradle,peekaboo --scene garden > family-garden.json
node skills/pine-pixel-world/scripts/presets.cjs check family-garden.json
```

输出是带演员配方的 `pine-cast`。在 JS 中用 `PinePresets.compose(actorId, actionIds, sceneId, partnerId)` 直接得到播放计划。`plan.sample(t)` 返回各演员的姿势，`plan.scenery(t)` 返回该时刻的场景。沿用片段的角色、道具数量、穿戴和接触点。动作需要的搭档可以在符合条件的预设中自动补齐。

## 修改和扩展

- **人物。** 用 `inspect people ID` 取得完整配方。用 `derive --from ID --id look_new_sage --label 名称 --patch change.json` 输出变体，例如补丁 `{"colors":{"top":"#527f74"},"parts":{"bag":null}}` 会染色并取下背包。用 `compose --person 文件 --actor look_new_sage --actions wave,walk` 试演。入库可照 `preset-collection.js` 中球员的例子调用 `PinePresets.addPerson(recipe)`。核对服装名、年龄及配件与全身图一致。
- **动作。** 阅读 `sport-clips.js` 的单人样例或 `duet-clips.js` 的双人接触采样。沿用 `PineMotion.registerAction` 的稳定 ID、显示名、分组、秒数、角色标签和纯相位采样器。每个片段最长 10 秒，需要较长的演出时串接或重复片段。新分组在 `studio-library.js` 的 `domains` 里归类。把所需物品写进 `items` 或 `fixtures`，数量和实际绘制一致。
- **物件和世界。** 用 `PineWorld.register(def, paint)` 定义独立可浏览的物件。手持物提供握点，沿用同一切片画笔绘制持握和摆放状态。用 `PineWorld.place` 布置，再用 `PinePresets.addScene(id, label, realm, score)` 发布预设。房间内部沿用父物件编号与局部坐标，楼梯沿用 `target`。完整例子在 `preset-collection.js`。独立扩展脚本可在页面中紧接这个文件加载。
- **核对成品。** 人物从正面、侧面检查全身和头像，动作试看准备、接触和回收，双人动作交换选择入口再看一次。运行 `node check-motion.cjs` 检查 SDK，`node tests/check-presets.cjs` 检查公开筛选与选角流程。首页链接形如 `index.html#view=actions&actor=look_court_club&action=tennis-forehand`。

预设入口仅读取随项目发布的内容。用户要求把新创作加入图鉴时，修改项目的预设源文件。源码中的 `character-v1.schema.json`、`score-v1.schema.json` 和 `cast-v1.schema.json` 描述可交换格式。分发时随作品保留 MIT 声明。
