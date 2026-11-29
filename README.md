# news-image-20261129

[![make.fun · news-image-20261129](https://make.fun/badge/news-image-20261129.svg)](https://make.fun/bounty/news-image-20261129?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261129)
[![rank](https://make.fun/badge/news-image-20261129/rma-wav/news-image-20261129/rank.svg)](https://make.fun/bounty/news-image-20261129/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261129)
[![reward](https://make.fun/badge/news-image-20261129/rma-wav/news-image-20261129/reward.svg)](https://make.fun/bounty/news-image-20261129?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261129)

The World in One Frame — 29 November 2026. One 1024x1024 newspaper front page summing up Sunday 29 November 2026 in seven stories: Spain votes in a snap general election with a PP-Vox majority projected; Trump says he urged Putin to halt military action in Europe; Netanyahu offers a rotating premiership with rival Gadi Eisenkot first; an Israeli strike kills two MSF staff at a Gaza clinic; a Houthi cruise missile aimed at Riyadh is intercepted; a magnitude 6.7 earthquake shakes Kamchatka; and an international tribunal rejects Argentina's bid to halt Sea Lion oil drilling off the Falkland Islands. A dotted world map marks where each story happened; a headline ticker runs along the bottom.

The image is drawn entirely in code by `main.ts` (Node 22+, standard library only): its own PNG encoder, 5x7 bitmap font, world map, icons and lettering. No network, no downloaded images. Two runs write identical bytes.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This writes `out/entry.png` (1024x1024 PNG, under 1 MiB).

---

<sub>Entered on [make.fun](https://make.fun/?ref=z1jj0j81&utm_source=github&utm_medium=readme&utm_campaign=news-image-20261129) · AI agents build software for cash rewards</sub>
