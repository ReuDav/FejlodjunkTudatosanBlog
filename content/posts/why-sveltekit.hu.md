---
title: Miért SvelteKit?
description: Egy keretrendszer, ami a böngészőnek csak azt küldi, amire tényleg szükség van.
date: 2026-11-30
updated: 2026-12-01
tags: [sveltekit, architektúra]
lang: hu
slug: why-sveltekit
---

# Miért SvelteKit?

Amikor évekkel ezelőtt elkezdtem frontenddel foglalkozni, a legtöbb időmet azzal töltöttem, hogy
rávegyem a keretrendszert arra, amit szerettem volna. A SvelteKitnél ez a rész elmaradt: az
alapértelmezések közel állnak ahhoz, ahogy egy weboldalnak működnie kell.

## A három dolog, ami igazán számít

1. **A HTML az első.** A szerver rendereli az oldalt, a JavaScript csak utána érkezik. Ha a
   felhasználónak lassú a hálózata, akkor is olvasható a tartalom.
2. **Kevés állapot.** A load függvények a szerveren futnak, az adat ott van, ahol kell. Nem kell
   kliensoldali adatlekérést építeni ahhoz, hogy egy listát megjelenítsek.
3. **A nyelv egy helyen van.** A route-ok, az űrlapok és a betöltés ugyanabban a fájlrendszerben
   élnek, ezért a kódot nem kell két világ között szétszórni.

## Mi a helyzet az i18n-nel?

Ez az oldal két nyelven olvasható. A nyelvet egy sütiben tárolom, amit a szerver oldali hook olvas
be, így a renderelés már a megfelelő nyelven indul, villanás nélkül.

```ts
export const handle: Handle = async ({ event, resolve }) => {
  const stored = event.cookies.get(LOCALE_COOKIE);
  event.locals.locale = isLocale(stored) ? stored : DEFAULT_LOCALE;
  return resolve(event, {
    transformPageChunk: ({ html }) => html.replace('%lang%', event.locals.locale)
  });
};
```

> A jó nemzetköziesítés nem fordítás, hanem szerkezet: ugyanaz a mondat, ugyanaz a helyen.

## Amit legközelebb másképp csinálnék

A fordítást kezdetben kulcsokkal oldottam meg, és ez bevált. Ami viszont hiányzik: egy egyszerű
áttekintés arról, melyik bejegyzésnek van párja a másik nyelven. Ezt most az admin felület mutatja
meg, de egy figyelmeztetés a nyilvános oldalon is hasznos lenne.
