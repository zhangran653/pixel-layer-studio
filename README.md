# Pixel Layer Studio

[English](README.md) · [简体中文](README.zh-CN.md) · [Open the studio](https://pixel.bestranran.ren/?lang=en)

Build a character from stacked 2D pixel slices and turn it through 360°. Start from one of 501 looks or roll a new one. The same editable character can try on clothes, pose for a portrait, play a short action and appear in a Three.js scene.

![A character preview beside the browsable gallery](preset-gallery-en.webp)

## Make a character

1. Open **Characters**. Choose a preset and select **Customize character**, or select **Random character** to start with a new look.
   [Open the customizer](https://pixel.bestranran.ren/?lang=en#view=people&edit=custom) · [Roll a character](https://pixel.bestranran.ren/?lang=en#view=people&edit=random)
2. Change the build, facial features, hairstyle, outfit, accessories and colours. Use the portrait toggle and rotate the preview to check the profile.
3. Select **Use this character**, then **Find actions for this character**. A duet supplies a compatible partner. Actions bring their own equipment.
4. Select **Download JSON** to keep the editable recipe. **Import JSON** opens it in the studio again. The recipe includes its pack versions, required external parts and MIT notice.

The studio includes 33 shape controls and four figure ratios on compatible recipes, 66 complete outfits and 135 wearable options across 15 accessory slots. **Random settings** can lock body, skin, hair or clothing, specify an age and seed, roll just the face or compare four candidates.

Editing happens in the browser. Your recipes stay in the file you download. A custom character link also carries the selected cast in its URL fragment, so opening it in a new tab restores the look. Share that link when you want someone else to see the character. The **English / 中文** menu keeps the current selection and filters.

## Explore

- **Characters** supports filters for age, era, collection, clothing, hairstyle, accessories, season and more. Returning from an action restores the original character and catalogue page. [Browse characters](https://pixel.bestranran.ren/?lang=en#view=people)
- **Actions** includes 506 short clips covering daily life, movement, sports, work, fantasy and family play. Preview an action, change either performer and inspect the equipment. [Sports](https://pixel.bestranran.ren/?lang=en#view=actions&domain=sport) · [Cradle a baby](https://pixel.bestranran.ren/?lang=en#view=actions&actor=look_workshop_baby&action=cradle&scope=actor)
- **World** includes 10 scenes and 93 objects. Orbit a scene, look inside a pavilion, climb stairs or inspect a prop in isolation. [World catalogue](https://pixel.bestranran.ren/?lang=en#view=world) · [Pavilion](https://pixel.bestranran.ren/?lang=en#view=world&scene=pavilion)
- **Skills** offers a Codex skill and a CLI for reusing, combining or adding presets. The repository also exposes the skill in `.agents/skills/`. [Skill instructions](skills/pixel-layer-studio/SKILL.md) · [Download the ZIP](https://pixel.bestranran.ren/skills/pixel-layer-studio.zip)

## Run locally

Open `index.html` directly for the 2D studio. For the full site, including Three.js, start an HTTP server at the repository root.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [English](http://127.0.0.1:8000/?lang=en) or [中文](http://127.0.0.1:8000/?lang=zh). The default follows the browser’s preferred supported language. The studio works without an account or a backend.

For Docker, run `docker compose up --build -d` and open [localhost:8080](http://127.0.0.1:8080/). The `PIXEL_BIND` and `PIXEL_PORT` variables select the listener for an existing HTTPS proxy.

## Compose and extend

```js
const plan = PinePresets.compose('look_court_club', ['tennis-forehand', 'tennis-volley'])
const performers = plan.sample(1.2)
const scenery = plan.scenery(1.2)
```

```sh
node skills/pixel-layer-studio/scripts/presets.cjs list actions tennis --lang en
node skills/pixel-layer-studio/scripts/presets.cjs compose --actor look_workshop_baby --partner look_workshop_mother --actions cradle,peekaboo --scene garden > family-garden.json
node skills/pixel-layer-studio/scripts/presets.cjs check family-garden.json
```

Use Node 22+ for the CLI. Register character recipes with `PinePresets.addPerson`, clips with `PineMotion.registerAction`, objects with `PineWorld.register` and scenes with `PinePresets.addScene`. The existing `Pine*` APIs and `pine-character` / `pine-cast` file identifiers support earlier recipes. [Preset examples](preset-collection.js) · [Character schema](character-v1.schema.json) · [Cast schema](cast-v1.schema.json) · [Three.js adapter](pine-three.mjs)

## Verify and license

```sh
node tests/check-presets.cjs
node check-motion.cjs
node tests/check-world.cjs
node check-appearance.cjs
python3 tools/pack-skill.py --check
```

Set `CHROME_BIN` to choose the browser for the gallery tests. [Development history (Chinese)](DEVELOPMENT-HISTORY.md)

The original code, character and motion assets, world objects, tools and skill are MIT licensed. Include the copyright and permission notice when redistributing them. The bundled Three.js files retain their authors’ MIT notice. [Project license](LICENSE) · [Chinese translation](LICENSE.zh-CN.md) · [Three.js license](vendor/three-r187/LICENSE)
