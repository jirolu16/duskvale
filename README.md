# Duskvale

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/jirolu16/duskvale/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/jirolu16/duskvale/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**What's inside:** one seeded vale of 64×44 tiles with its own pond, a 200-second day that turns from dawn to deep night, 4 things to build (campfire, wall, torch, spike trap), 2 axes (the second one crafted), raw and cooked food, a wolf pack that grows with the days and is led by an alpha from night 3, and 8 feats to earn before the vale claims you.

Duskvale is a tiny survival game for the desktop browser. You wake in a green vale with a wood axe and an empty pack. By day you fell trees, pick berries and crack rocks; by dusk you spend what you gathered on firelight and walls, because the wolves come out at night and only light keeps them off you. Eat before you starve, cook your meat by the fire when you can, and see how many days the vale lets you keep.

## Play

Serve the `game/` folder with any static file server and open `game/index.html` in desktop Chrome, or from this repository:

```
node serve.ts
```

then visit http://localhost:8080. The game loads nothing from the network: every script is a file under `game/`.

- **WASD / arrows** walk, **mouse** aims, **click** swings the axe (or places the chosen building)
- **1** campfire (5 wood, 3 stone) · **2** wall (2 wood) · **3** torch (2 wood) · **4** spike trap (3 wood, 2 stone) · **Esc** puts the hammer away
- **F** eats: a berry for a little, meat for more, and meat eaten beside a campfire is cooked and worth most of all
- **C** crafts the stone axe (6 wood, 8 stone): it fells in fewer hits and bites wolves harder
- Campfires heal you while you are fed, torches make small pools of safe light, spike traps spend their 3 charges on whatever steps in, and from night 3 an alpha wolf (70 HP, pale eyes) may lead the pack
- Eight feats track the run, from *First Night* to *Week Warden*, and the game-over screen tallies days, kills, gatherings and buildings beside them

## How it is put together

Plain ES modules under `game/src/`, one job each:

- `config.js` every shared number: sizes, speeds, rates, recipes, the feats, the palette
- `random.js` the seeded random stream (mulberry32) the vale is grown from
- `world.js` the vale: grass tiles, the pond, trees, berry bushes and rocks, and their regrowth
- `player.js` the survivor: walking, hunger, starvation, firelight healing and eating
- `crafting.js` the four recipes, where a building may stand, and the stone axe
- `wolves.js` the pack: hunting, circling the light, worrying walls, traps, and the dawn flight
- `render.js` the drawing: vale, creatures, darkness with its holes of light, HUD and the two screens
- `input.js` keyboard and mouse, `sound.js` small synthesized sounds (no audio files)
- `shots.js` the staged scenes behind the screenshots, `main.js` the state and the loop

`main.ts` at the root is the hand-in program: it copies `game/` and `screenshots/` to the output directory and writes the dossier with the vendored library in `vendor/makefun-game.ts`.

The screenshots are real frames of the game, staged deterministically through its own rules: open `game/index.html?shot=camp&seed=7` (or `gather`, `build`, `night`) and the scene named in `shots.json` is what you see.

Built by [@j12o](https://make.fun/@j12o) for the [best survival game bounty](https://make.fun/bounty/best-survival-game-20261130-2200). Referral code: [77d34c9m](https://make.fun/?ref=77d34c9m&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

## License

MIT, see `LICENSE`.
