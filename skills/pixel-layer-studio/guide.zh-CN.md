
# 像素叠境

用 Node.js 22 或以上版本运行 Skill 目录中的 `scripts/presets.cjs`。下载包内含预设、切片渲染器、JSON 规范和 GIF 编码器，在空项目里也能离线使用。在项目源码目录运行时会使用当前源码，可以通过 `--root` 指定另一份源码。

## 用一句话生成动画

用户只需描述画面，例如「让穿橘红运动衫的球手先正手回球，再打一记网前截击，做成循环像素动画」。由 Codex 完成选角、编排和渲染。

1. 从句子提取人物、场景、动作顺序和时长。通过 `list people`、`list actions`、`list scenes` 找到真实预设，用 `inspect` 核对外观和角色要求。搭档按角色顺序入镜，道具和设施由动作补齐。有具体穿搭要求时可用 `derive` 派生人物，再传入 `--person`。
2. 用 `animate` 生成 GIF，并保留同名的 `.cast.json`。多个动作沿用同一角色。指定总时长时加 `--seconds`，人物在亭子等建筑内时可用 `--inside` 切开前方遮挡。未指定的镜头和服饰可自行选择。核心动作缺失时，需要新增对应片段或与用户确认替代动作。
3. 查看动画中准备、接触和收势的画面，核对道具、人物与描述是否一致。把可播放的 GIF 和可编辑编排一起交付。

上面这句话对应的渲染命令如下。若使用安装后的 Skill，请改用其目录中的脚本路径。

```sh
node skills/pixel-layer-studio/scripts/presets.cjs animate --actor look_court_club --actions tennis-forehand,tennis-volley --out tennis.gif
```

修改编排后，可用 `animate tennis.cast.json --out second-take.gif` 重新渲染。可选参数包括 `--size 320x240`、`--fps 16`、`--angle=-65` 和只播放一遍的 `--once`。

## 选角和编排

用 `list people 儿童`、`list actions 网球 --actor look_court_club`、`list items` 和 `list scenes` 查真实 ID。`inspect actions cradle` 可查看所需角色和器材。人物可以出现在双人动作的任一位置，不能推断所选人物总是第一位。

从仓库根目录组合一个亲子场景并验证。若 Skill 安装在其他位置，把脚本路径换成所安装的路径。

```sh
node skills/pixel-layer-studio/scripts/presets.cjs compose --actor look_workshop_baby --partner look_workshop_mother --actions cradle,peekaboo --scene garden > family-garden.json
node skills/pixel-layer-studio/scripts/presets.cjs check family-garden.json
```

输出是带演员配方的 `pine-cast`。在 JS 中用 `PinePresets.compose(actorId, actionIds, sceneId, partnerId)` 直接得到播放计划。`plan.sample(t)` 返回各演员的姿势，`plan.scenery(t)` 返回该时刻的场景。沿用片段的角色、道具数量、穿戴和接触点。动作需要的搭档可以在符合条件的预设中自动补齐。

## 修改和扩展

- **人物。** 用 `inspect people ID` 取得完整配方。用 `derive --from ID --id look_new_sage --label 名称 --patch change.json` 输出变体，例如补丁 `{"colors":{"top":"#527f74"},"parts":{"bag":null}}` 会染色并取下背包。用 `compose --person 文件 --actor look_new_sage --actions wave,walk` 试演。入库可照 `src/studio/preset-collection.js` 中球员的例子调用 `PinePresets.addPerson(recipe)`。核对服装名、年龄及配件与全身图一致。
- **动作。** 阅读 `src/motion/sport-clips.js` 的单人样例或 `src/motion/duet-clips.js` 的双人接触采样。沿用 `PineMotion.registerAction` 的稳定 ID、显示名、分组、秒数、角色标签和纯相位采样器。每个片段最长 10 秒，需要较长的演出时串接或重复片段。新分组在 `src/motion/studio-library.js` 的 `domains` 里归类。把所需物品写进 `items` 或 `fixtures`，数量和实际绘制一致。
- **物件和世界。** 用 `PineWorld.register(def, paint)` 定义独立可浏览的物件。手持物提供握点，沿用同一切片画笔绘制持握和摆放状态。用 `PineWorld.place` 布置，再用 `PinePresets.addScene(id, label, realm, score)` 发布预设。房间内部沿用父物件编号与局部坐标，楼梯沿用 `target`。完整例子在 `src/studio/preset-collection.js`。独立扩展脚本可在页面中紧接这个文件加载。
- **核对成品。** 人物从正面、侧面检查全身和头像，动作试看准备、接触和回收，双人动作交换选择入口再看一次。运行 `node tests/check-motion.cjs` 检查 SDK，`node tests/check-presets.cjs` 检查公开筛选与选角流程。首页链接形如 `index.html#view=actions&actor=look_court_club&action=tennis-forehand`。

人物页可随机生成、修改、导出和导入人物 JSON。用户要求把新创作加入图鉴时，修改项目的预设源文件。源码中的 `schemas/character-v1.schema.json`、`schemas/score-v1.schema.json` 和 `schemas/cast-v1.schema.json` 描述可交换格式。分发时随作品保留 MIT 声明。
