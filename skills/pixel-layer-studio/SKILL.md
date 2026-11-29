---
name: pixel-layer-studio
description: Turn a one-sentence scene description into a finished pixel animation GIF and editable cast. Find, customize and animate slice-stacked characters with compatible actions, partners, props and scenery. 根据一句中文或英文描述生成像素动画。
license: MIT
---

# Pixel Layer Studio

Run this skill’s `scripts/presets.cjs` with Node.js 22 or later. The downloaded ZIP includes the renderer, preset catalogue, schemas and GIF encoder. You can work offline in an empty project. In a studio checkout the CLI reads its current sources. Use `--root` to select another checkout. [中文指南](guide.zh-CN.md)

## Make an animation from a sentence

When asked for an animation, deliver a playable GIF and its editable `.cast.json`. Interpret the sentence in the conversation. Preserve the specified characters, setting, action order and timing. Choose the remaining details yourself.

1. Search `list people`, `list actions` and, when the setting matters, `list scenes`. Inspect matches for actual outfit, age, role order and equipment. A baby can occupy the second role. Each clip supplies its registered props and fixtures. For a specific outfit, use `derive` and pass the recipe via `--person`.
2. Render the selected IDs with `animate`. Keep the same performer across beats, use `--seconds` for a requested total length and `--inside` for a performer inside a structure. Choose a fresh output filename in the user’s workspace. An unsupported central action needs a corresponding authored clip or an agreed substitution.
3. Open the GIF or inspect several frames for the requested action, visible props and readable silhouettes. Return the animated image and the editable cast file.

For “An orange-shirted player hits a forehand, then a volley”, the entire render is one command. Run it from the checkout, or invoke the installed skill’s script by its path.

```sh
node skills/pixel-layer-studio/scripts/presets.cjs animate --actor look_court_club --actions tennis-forehand,tennis-volley --out tennis.gif
```

The output includes the GIF path, frame count, duration and cast path. Replay an edited score with `animate tennis.cast.json --out second-take.gif`. Optional settings include `--size 320x240`, `--fps 16`, `--angle=-65` and `--once`.

## Cast a scene

Use `list people child --lang en`, `list actions tennis --actor look_court_club --lang en`, `list items` and `list scenes` to discover real IDs. Inspect an action such as `cradle` for its roles and props. The selected performer may occupy either slot in a duet.

```sh
node skills/pixel-layer-studio/scripts/presets.cjs compose --actor look_workshop_baby --partner look_workshop_mother --actions cradle,peekaboo --scene garden > family-garden.json
node skills/pixel-layer-studio/scripts/presets.cjs check family-garden.json
```

The exported `pine-cast` includes the character recipes. From JavaScript, `PinePresets.compose(actorId, actionIds, sceneId, partnerId)` supplies a playable plan. Sample actors with `plan.sample(t)` and props with `plan.scenery(t)`. Respect the clip’s role order, contact points and equipment counts.

## Edit and extend

- **Characters.** The character studio can roll, customize and exchange recipe JSON. For scripted edits, inspect a person and use `derive --from ID --id look_new_sage --label Sage --patch change.json`. A patch such as `{"colors":{"top":"#527f74"},"parts":{"bag":null}}` recolours the top and removes the bag. Pass the resulting recipe to `compose --person sage.json --actor look_new_sage --actions wave,walk`.
- **Actions.** Follow the solo and partner examples in `src/motion/sport-clips.js` and `src/motion/duet-clips.js`. Register a stable ID, bilingual label, roles and phase sampler. Keep clips around ten seconds or shorter. Declare hand props and fixtures with the action. Map its group to a domain in `src/motion/studio-library.js`.
- **World.** Register a reusable object with `PineWorld.register(def, paint)`, place instances with `PineWorld.place`, then register the score with `PinePresets.addScene`. Interior props use parent-relative coordinates. Stair actions use a target.
- **Publishing.** Register a new character with `PinePresets.addPerson(recipe)`. Add display translations to `src/studio/preset-locale.js`. Rotate the full body and face through a side view, sample preparation/contact/recovery poses and try either entry role in a duet. Run `node tests/check-motion.cjs` and `node tests/check-presets.cjs`. The character, score and cast schemas live in `schemas/`. Include the project's MIT notice when redistributing original assets.
