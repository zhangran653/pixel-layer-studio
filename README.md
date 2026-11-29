# Pixel Layer Studio

**English** · [简体中文](README.zh-CN.md)

[English README online](https://pixel.bestranran.ren/readme-en.html) · [中文 README 在线阅读](https://pixel.bestranran.ren/readme-zh.html) · [Open the studio](https://pixel.bestranran.ren/?lang=en)

<!-- readme-body -->

Pixel Layer Studio is an open-source pixel art workshop for making characters, dressing them and putting them in motion. Turn the figure in the terracotta jacket all the way around and you can see the braid, jacket and skirt from the back. The renderer projects stacked 2D pixel slices onto a Canvas 2D surface, using depth to decide which pixels are visible at each angle. The same character can change clothes and play the same action again.

![Character gallery with a full-body view of the terracotta-jacket character and a grid of looks to filter by age, outfit and collection](assets/screenshots/preset-gallery-en.webp)

## Start with one character

1. **Pick a look.** The gallery has 501 editable presets across adults, children, toddlers and babies. Select “Braided halo · terracotta frog-button jacket” and choose **Customize character** to follow this example. [Open this character in the editor](https://pixel.bestranran.ren/?lang=en#view=people&actor=look_silkloom_weft&edit=custom)
2. **Shape the profile and try an outfit.** In **Head & profile**, turn the head sideways to see how nose-to-lip distance, chin projection and chin roundness affect its silhouette. In **Hair & clothes**, change individual pieces or borrow another character’s outfit. To explore variations, use **Random settings** to keep the hair and clothes, then **Compare four faces**. [Roll a character](https://pixel.bestranran.ren/?lang=en#view=people&edit=random)
3. **Try the character in an action.** Choose **Use this character**, then **Find actions for this character**. Returning takes you to the same character and gallery page. Trying another look replaces the current preview. The public gallery, search results and casting lists show only the presets shipped with the project.

Randomized, customized and imported characters live only in the open page. **Refreshing or closing it clears the character**, including a trial in the action player or 3D preview. To keep or share a character, choose **Download JSON** before refreshing. Open the file with **Import JSON** to use it again. Links open the published presets.

<details>
<summary>See the head and profile controls in the editor</summary>

![Portrait of the same character alongside sliders for face width, head depth, facial relief and nose-to-lip distance](assets/screenshots/studio-head-en.webp)

</details>

## Put a character in motion and explore a scene

| Lend a book | Rest in the pavilion |
| --- | --- |
| ![An adult bends their knees to hand an open book to a child. Both performers and the book are listed below the preview](assets/screenshots/studio-book-en.webp) | ![A child under a green-roofed pavilion, with a desk, a chair and a blossoming tree beside it](assets/screenshots/studio-pavilion-en.webp) |
| This duet lasts 3.05 seconds. Scrub to about 1.5 seconds and turn to 270° to see the hands meet at the book. Try changing the partner. The clip provides the book for either cast. [Play the duet](https://pixel.bestranran.ren/?lang=en#view=actions&actor=look_silkloom_weft&partner=look_artclub_clay&action=lend-book) | Orbit the pavilion to see the roof and posts pass in front of the character. Choose **Interior** to lift the roof and hide the front posts, revealing the book and potted plant on the desk. [Explore the pavilion](https://pixel.bestranran.ren/?lang=en#view=world&scene=pavilion) |

<details>
<summary>Look inside the pavilion from the same angle</summary>

![Interior view from the same angle, showing the character on the raised floor, chair, open book and potted plant](assets/screenshots/studio-pavilion-inside-en.webp)

</details>

The library has 506 actions, each ten seconds or shorter, that you can sequence and loop. They range from typing, drinking water and cradling a baby to tennis, swimming and skiing. The world catalogue includes 93 objects you can inspect individually and ten assembled scenes. [Browse sports](https://pixel.bestranran.ren/?lang=en#view=actions&domain=sport) · [Browse the world](https://pixel.bestranran.ren/?lang=en#view=world)

## Make an animation from one sentence

After installing the Skill in your Codex project, try **“Use $pixel-layer-studio to make a looping pixel GIF of an orange-shirted tennis player hitting a forehand, then a volley.”** The Skill chooses the cast, supplies the racket and ball, and writes a GIF and an editable cast file. The downloadable ZIP includes the library and renderer and runs offline with Node.js 22 or later. [Download the Skill](skills/pixel-layer-studio.zip) · [Play the 4.35-second result](assets/examples/tennis.gif) · [Edit this cast](assets/examples/tennis.cast.json)

## Use it in your own project

Character models and clothing live in `src/characters/` and `src/wardrobe/`. Actions are in `src/motion/`, props and scenery in `src/world/`, and the editor and renderer in `src/studio/` and `src/three/`. The HTML entry points stay at the repository root. Screenshots used in this guide are in `assets/screenshots/`, and development comparisons are in `studies/`.

From the repository root, start a static server to use the full studio and Three.js preview. You can also open `index.html` directly for the 2D studio.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

[Local studio](http://127.0.0.1:8000/?lang=en) · [Three.js character adapter](src/three/pine-three.mjs)

For Docker, run `docker compose up --build -d` from the same directory and open [localhost on port 8080](http://127.0.0.1:8080/).

The command-line tool uses the same presets as the browser. With Node.js 22 or later, these commands export both characters and the book handoff shown above, then check that the cast can play the clip.

```sh
node skills/pixel-layer-studio/scripts/presets.cjs compose --actor look_silkloom_weft --partner look_artclub_clay --actions lend-book > lend-book.json
node skills/pixel-layer-studio/scripts/presets.cjs check lend-book.json
```

A character recipe records parts, colours and shape parameters. Each action declares the roles and props it needs. On a page that loads the studio scripts, you can sample both performers’ poses 1.5 seconds into the handoff.

```js
const plan = PinePresets.compose('look_silkloom_weft', ['lend-book'], undefined, 'look_artclub_clay')
const [adult, child] = plan.sample(1.5)
```

The included Codex skill can find presets, derive a new look or help you add a clip. [Skill guide](skills/pixel-layer-studio/SKILL.md) · [Download the skill](skills/pixel-layer-studio.zip) · [Character JSON schema](schemas/character-v1.schema.json) · [Cast JSON schema](schemas/cast-v1.schema.json) · [World format (Chinese)](docs/world-standard.md)

## License

The original code, characters, actions, world objects and skill are MIT licensed. Keep the copyright and permission notice when using or redistributing them. Three.js and the bundled gifenc 1.0.3 encoder include their authors’ MIT notices. [MIT license](LICENSE) · [Chinese translation](LICENSE.zh-CN.md) · [Three.js license](vendor/three-r187/LICENSE) · [GIF encoder license](skills/pixel-layer-studio/scripts/vendor/gifenc-1.0.3/LICENSE.md)
