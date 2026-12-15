# Terv: magyar és angol külön URL-en, `hreflang`-gal

Állapot: kész, az 1–8. lépés kész. 2026-12-15.
Kiindulás: ma a hu és az en ugyanazon az URL-en él, és csak a `locale` cookie dönti el, melyik jön le. Ezért nincs `hreflang`, a canonical mindkét nyelven ugyanaz, és a sitemap slugonként egy bejegyzést ad.

## 1. Döntés: melyik URL-séma legyen

Három lehetőség van:

- **A) Mindkét nyelv kap előtagot:** `/hu/...` és `/en/...`, a `/` átirányít.
- **B) Csak az angol kap előtagot:** a magyar marad a mostani URL-eken, az angol `/en/...` alá kerül. (Ajánlott.)
- **C) Külön domain vagy alkalmazásnyelv:** túl sok munka, és szétválasztja a domain erejét.

Ajánlás: **B**. Indoklás:

- A magyar URL-ek nem változnak, tehát nincs átirányítási hullám, nincs elveszett indexelt oldal, és a mostani canonical-, sitemap- és link-struktúra helyben marad.
- A magyar a fő nyelv (`DEFAULT_LOCALE`), ezért a legrövidebb URL neki jár.
- A kereső minden URL-hez egy nyelvet lát, és a `hreflang` egyértelműen megmondja, melyik a párja.

Ár: minden belső link és canonical számolni fog a nyelvi előtaggal (lásd 6. pont).

## 2. Az új URL-ek

| Oldal | Magyar | Angol |
| --- | --- | --- |
| Főoldal | `/` | `/en` |
| Blog lista | `/blog` | `/en/blog` |
| Bejegyzés | `/blog/<slug>` | `/en/blog/<slug>` |
| Rólam | `/rolam` | `/en/rolam` |
| Projektek | `/projektek` | `/en/projektek` |
| Kapcsolat | `/kapcsolat` | `/en/kapcsolat` |
| RSS | `/rss.xml` | `/en/rss.xml` |
| Admin, robots, sitemap, media | változatlan, előtag nélkül | – |

Döntés a magyar útvonalnevekről: a `/rolam`, `/projektek`, `/kapcsolat` szót az angol oldal is megtartja. Így a fordítás nem kér külön útvonal-táblát, és egy slug mindkét nyelven ugyanaz. Ha később angol útvonalnevek kellenek (`/en/about`), az csak egy leképező tábla a 6. pontban.

## 3. Útvonalszerkezet SvelteKitben

A közös útvonalak egy opcionális nyelvi szegmens alá kerülnek, paraméter-matcherrel:

```
src/routes/
  [[lang=lang]]/          ← opcionális: / vagy /en
    +page.svelte          (főoldal)
    blog/+page.svelte
    blog/[slug]/...
    rolam/ projektek/ kapcsolat/
    rss.xml/+server.ts    (a /en/rss.xml is innen jön)
  admin/ ...              ← marad előtag nélkül
  locale/ ...             ← megszűnik (lásd 7. pont)
  robots.txt/ sitemap.xml/ media/[name]/  ← marad előtag nélkül
```

- `src/params/lang.ts`: `export const match = (param) => param === 'hu' || param === 'en';`
  Ez akadályozza meg, hogy a `/admin` vagy egy elgépelt első szegmens nyelvként értelmeződjön. Fontos: a matcher csak `en`-t engedjen át, ha a B sémát választjuk, mert a magyar előtag nélkül megy. (Ha később mégis kell `/hu`, csak a matcherbe kerül be.)
- A `+page.server.ts` fájlok `params.lang`-ot kapnak `params.slug` mellett.
- Az admin, a `robots.txt`, a `sitemap.xml` és a `media` route-ok static útvonalként megelőzik az opcionális paramétert, de a biztonság kedvéért maradjanak a `[[lang]]` mappán kívül.
- A `+layout.server.ts` és a komponensek nem változnak szerkezetben.

## 4. A nyelv feloldása (a cookie kikerül az oldalak útjából)

Ma: `src/hooks.server.ts` a `locale` cookie-ból állítja a `locals.locale`-ot, és a `transformPageChunk` írja be a `%lang%`-ot az `<html lang>`-ba.

Új: a hook az **útvonal első szegmenséből** olvassa a nyelvet. A `handle` futtatásakor az `event.params` még üres, ezért pathname-ből kell dolgozni:

```
const [, first] = event.url.pathname.split('/');
const locale = isLocale(first) ? first : DEFAULT_LOCALE;
event.locals.locale = locale;
```

Ez a B sémában elég, mert csak az `en` előtag létezik. A `%lang%` beírása marad, tehát az `<html lang>` továbbra is helyes lesz minden URL-en.

A cookie sorsa:

- Az oldalak rendereléséből kikerül. Ez javítja a gyorsítótárazást is: ma a válasz a cookie-tól függ, ami megosztott cache-nél kockázat.
- A `/` marad magyar 200-zal, **átirányítás nélkül**. Így a kereső mindig ugyanazt látja, és nincs `Accept-Language`-függő átirányítás (az rontja a kúszást).
- Ha kell emlékeztető, a cookie csak a nyelvválasztó alapértékét adhatja, a tartalmat nem.

## 5. `hreflang`, canonical, `og:locale`

A `src/lib/components/Seo.svelte` kap egy nyelvtudatos útvonal-számítást. Új bemenet nem kell hozzá, a `page.data.locale` és a `page.url.pathname` elég.

- `canonical`: mindig az önmagára mutató URL (a mostani viselkedés marad, csak az előtaggal).
- `hreflang`: három `link rel="alternate"` sor:
  - `hreflang="hu"` → a magyar pár
  - `hreflang="en"` → az angol pár
  - `hreflang="x-default"` → a magyar pár
- Csak akkor adjuk ki a párra mutató sort, ha a pár **létezik**. Fordítás nélküli bejegyzésnél tehát csak `hu` és `x-default` megy ki, angol oldal pedig nem jön létre (lásd 8. pont).
- `og:locale` marad (`hu_HU` / `en_US`), és mellé `og:locale:alternate` a másik nyelvvel.

## 6. Belső linkek

Ez a munka nagy része: 16 helyen van `href="/..."` (Header, PostCard, blog vissza-link, főoldal, `szerkesztes-helyben`). Kell egy kis segédfüggvény, például `src/lib/i18n/paths.ts`:

```
localize('/blog', 'en')      // '/en/blog'
localize('/', 'en')          // '/en'
localize('/blog', 'hu')      // '/blog'
```

Ezt használja:

- `Header.svelte` navigáció és az `isActive` ellenőrzés (az előtagot le kell vágni, mielőtt hasonlít),
- `PostCard.svelte` két linkje,
- `src/routes/blog/[slug]/+page.svelte` vissza-linkjei,
- `+page.svelte` (főoldal) linkjei,
- `+layout.svelte` RSS `link rel="alternate"` (`/rss.xml` vagy `/en/rss.xml`),
- `Seo.svelte` canonical és `hreflang`.

Külön figyelmet kér: a bejegyzések markdownjában lévő relatív link (`/blog/...`). Ha van ilyen, a rendereléskor kell előtagot kapnia, különben az angol olvasó magyar oldalra lép.

## 7. A nyelvválasztó

Ma: `LanguageSwitcher.svelte` egy `POST /locale` űrlapot küld, a szerver beállítja a cookie-t, és visszairányít.

Új: egyszerű link a pár URL-re (`<a href={localize(path, other)} hreflang="en">`). Ez jobb, mert:

- a nyelvváltás megosztható és könyvjelzőzhető,
- nincs POST, nincs cookie, nincs `/locale` végpont (a route törölhető),
- a kereső követheti.

A `lang.switchTo.*` szövegek maradnak. Ha a bejegyzésnek nincs fordítása, a link a másik nyelv listájára visz, vagy elmarad.

## 8. Hiányzó fordítás kezelése

Ma a `getPost()` visszaesik a másik nyelvre, és ugyanaz a HTML 200-zal kijön mindkét nyelven. Külön URL mellett ez duplikált tartalom lenne. Terv:

- `getPost(slug, 'en')` csak akkor ad 200-at, ha van `en` változat.
- Ha nincs: `302` átirányítás a magyar URL-re (ideiglenes, mert később jöhet fordítás). A `hreflang` ilyenkor nem hirdet angol párt.
- A `/en/blog` lista csak azokat hozza, amiknek van angol változata. Ha üres, marad a mostani `blog.empty` szöveg.
- A `blog.fallback` szöveg és a `fallback` jelző a kártyán feleslegessé válik a listában; a `getPostsForLocale` átadhatja a helyét egy egyszerű, nyelvre szűrt listának.
- A sitemap és az RSS ugyanezt a szabályt kövesse: csak létező oldal kerüljön bele.

## 9. Sitemap `hreflang`-gal

`src/routes/sitemap.xml/+server.ts`:

- minden oldalhoz két `<url>` bejegyzés (hu és en), kivéve ha a pár nem létezik,
- minden `<url>` kap `xhtml:link rel="alternate" hreflang="hu|en|x-default"` sorokat, ezért a `<urlset>` elemre be kell tenni az `xmlns:xhtml="http://www.w3.org/1999/xhtml"` névteret,
- a `lastmod` marad a posztokon, és most már a nyelvpáronként külön dátum is lehet,
- a statikus oldalak `lastmod`-ja továbbra is üres (ez a 6. pont a külön listán).

## 10. RSS

- `/rss.xml` = magyar, `/en/rss.xml` = angol. A mostani `?lang=en` kérés `301`-gyel menjen az új útvonalra, hogy a meglévő olvasók ne törjenek el.
- Az `<atom:link rel="self">` az új URL-t adja.
- Az itemek linkje a nyelvi URL legyen, és csak létező fordítás kerüljön bele.

## 11. Mi marad, és mi tűnik el

- Marad: `%lang%` az `<html lang>`-ban, `og:locale`, a `sitemap` és `robots` dinamikus előállítása, a `x-robots-tag` a `/szerkesztes-helyben` oldalon (előtag nélkül).
- Megszűnik: `LOCALE_COOKIE` a renderelésből, a `src/routes/locale/+server.ts` POST végpont, a `blog.fallback` útvonal-logika.
- Nem változik: admin, feltöltés, API, CSP, biztonsági fejlécek. Az admin UI nyelve a `DEFAULT_LOCALE` lesz (ma a cookie-tól függött).

## 12. Sorrend, ahogy érdemes megcsinálni

1. ✅ Kész. `params/lang.ts` + a route-ok áthelyezése a `[[lang=lang]]` alá, linkek nélkül. Cél: a `/` és az `/en` kiszolgál, a régi URL-ek működnek.
2. ✅ Kész. Hook: nyelv a pathname-ből, cookie kivétele. Ellenőrzés: `<html lang>` mindkét URL-en helyes.
3. ✅ Kész. `localize()` segédfüggvény (`localePath`), és mind a 16 belső link átállítása.
4. ✅ Kész. Nyelvválasztó linkké alakítása, `/locale` route törlése.
5. ✅ Kész. `Seo.svelte`: canonical + `hreflang` + `og:locale:alternate`.
6. ✅ Kész. Hiányzó fordítás szabálya (`getPost`, lista, 302), `blog.fallback` kivezetése.
7. ✅ Kész. Sitemap `xhtml:link` + RSS új útvonal.
8. ✅ Kész. Ellenőrzés és csak utána deploy.

## 13. Ellenőrzés (a terv része)

- `npm run build` hiba nélkül.
- Minden oldal mindkét nyelven 200, az `<html lang>` helyes.
- Egy bejegyzés HTML-jében ott a három `link rel="alternate"`, és a canonical önmagára mutat.
- `curl -sI /en | head -1` → 200; `curl -s /sitemap.xml | grep hreflang` → minden pár szerepel.
- Fordítás nélküli bejegyzésnél `/en/blog/<slug>` → 302 a magyar URL-re.
- A régi URL-ek változatlanul 200-at adnak (B séma miatt nincs átirányítás).
- Keresőoldali ellenőrzés csak éles domain és Search Console hozzáférés után lehetséges; addig ez nem mérhető.

## 14. Kockázatok és költségek

- **Linkek kimaradhatnak.** A legvalószínűbb hiba, hogy egy belső link előtag nélkül marad, és az angol olvasó magyarba lép. Ezért a 3. lépés után érdemes végigolvasni az összes `href`-et.
- **Duplikált tartalom átmenetileg.** Ha a 6. lépés kimarad, ugyanaz a bejegyzés két URL-en 200-zal kijön. Ezt a lépést nem szabad kihagyni a deploy előtt.
- **RSS olvasók.** A `?lang=en` átirányítás nélkül a meglévő feliratkozók üres feedet látnának.
- **Becslés:** a route-áthelyezés és a hook ~1 nap, a linkek és a nyelvválasztó ~fél nap, a `hreflang`/canonical/sitemap/RSS ~1 nap, a fordítás-szabály és a tesztelés ~fél nap. Összesen kb. 3 munkanap, egyszeri munka.
