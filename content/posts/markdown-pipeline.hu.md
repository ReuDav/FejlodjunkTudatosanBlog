---
title: Adatbázis nélküli blog, ami mégis azonnal frissül
description: Hogyan lesz egy feltöltött markdown fájlból pár másodperc alatt olvasható bejegyzés.
date: 2026-11-24
updated: 2026-12-01
tags: [markdown, architektúra, admin]
lang: hu
slug: markdown-pipeline
---

# Adatbázis nélküli blog, ami mégis azonnal frissül

Egy személyes blognál az adatbázis gyakran több gond, mint haszon: migrációk, kapcsolatok,
biztonsági mentések. Pedig egy szerzőnek nincs szüksége relációs modellre, elég egy mappa tele
markdown fájlokkal.

## A folyamat

A feltöltés négy lépésből áll, és mindegyik a szerveren történik:

1. Az admin űrlap `.md` vagy `.txt` fájlt küld.
2. A szerver kiolvassa a fejlécet (cím, dátum, címkék, nyelv, slug).
3. A fájl `slug.nyelv.md` néven a `content/posts` mappába kerül.
4. A következő kérésnél a blog már a friss listát olvassa be a lemezről.

Nincs cache, amit üríteni kellene, mert nincs mit elavulni hagyni. A lista minden betöltésnél a
fájlrendszerből épül fel, ami ennél a méretnél (néhány száz bejegyzés) bőven elég gyors.

```ts
const files = await fs.readdir(POSTS_DIR, { withFileTypes: true });
const posts = await Promise.all(files.map((file) => readPost(file.name)));
```

## Amire figyelni kell

- **Írási jog.** A folyamatnak írhatónak kell lennie a tartalom mappára. Konténerben ez kötetet
  (volume) jelent, nem a buildelt image-et.
- **Feltöltés utáni átrendezés.** A `rename` atomikus, így félig írt fájl nem kerül be a listába.
- **Biztonsági mentés.** Backup nélkül a mappa az egyetlen példány. Egy cron és egy `rsync` sokat
  segít.

> A legegyszerűbb megoldás, ami működik, általában a legtovább is működik.
