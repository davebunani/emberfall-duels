# emberfall-duels

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/davebunani/emberfall-duels/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/davebunani/emberfall-duels/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

**Emberfall Duels** — a three-lane elemental card battler against the Ashen Warden.
Summon Ember, Tide, Thorn and Storm creatures, chain matching elements for +1 Power,
exploit the elemental cycle (Ember > Thorn > Storm > Tide > Ember) for +2 clash damage,
and counter the Warden's foretold intent every turn. Reduce the Warden from 20 life to 0.

- Complete duel: title screen, how-to-play, telegraphed AI intent, spells (blast / heal /
  draw / buff), chain combos, victory & defeat screens with duel statistics and rematch.
- Mouse and keyboard (1–7 pick a card, arrows + Enter choose a lane, Space ends the turn).
- Pure static files, no network, no libraries; all art is inline SVG/CSS and every sound
  is synthesized with WebAudio.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
# or just open game/index.html in a desktop browser via any static server
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=mmzmnfyj&utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
