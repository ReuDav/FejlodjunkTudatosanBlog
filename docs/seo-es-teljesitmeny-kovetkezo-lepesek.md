# SEO és teljesítmény – következő lépések

Állapot: 2026-12-12. Érték szerint rendezve, a legfontosabb elöl.
Minden pontnál ott van, miért éri meg.

## Elkészült (a korábbi lista pontjai)

- **5. Placeholder kontakt adatok** – kész. `src/lib/data/site.ts`: `reucovd@gmail.com`, `https://github.com/ReuDav`. Commit: `0ef697d`.
- **6. `noindex` a `/szerkesztes-helyben` oldalra** – kész. Meta tag már volt; most `x-robots-tag: noindex` fejléc (`src/hooks.server.ts`) és `Disallow: /szerkesztes-helyben` a `robots.txt`-ben. Commit: `0ef697d`.
- **Sitemap és RSS a szerkesztés napjából** – kész. A sitemap `lastmod` és az RSS `pubDate` most a poszt `modified` dátumát használja, a `lastBuildDate` a legfrissebb ilyen dátum. Commit: `8c410ca`.
  Miért éri meg: eddig a publikálás dátuma volt mindenhol, így a javított poszt régi dátumot mutatott, és a kereső lassabban kúszott rá újra.
- **„Frissítve” sor a poszt fejlécében** – kész. Csak akkor jelenik meg, ha a `modified` későbbi a publikálás dátumánál. Commit: `5375b65`.
  Miért éri meg: az olvasó látja, hogy a cikk naprakész, és ez ugyanazt a dátumot mutatja, amit a sitemap és a JSON-LD `dateModified` ad.
- **301 és 410 a régi címekre** – kész. A mozgatott poszt 301-et kap az új címre, a végleg törölt poszt 410-et a 404 helyett. Részletek: [Átirányítás és törölt posztok](#átirányítás-és-törölt-posztok-301--410). Commitok: `08f217c`, `d8805d3`.
- **`Person` JSON-LD a `/rolam` oldalon** – kész. A `Seo` komponens `person` propja egy `Person` blokkot ad: `name`, `email`, `url`, `sameAs` (GitHub, LinkedIn). Commit: `0fb420b`.
  Miért éri meg: a kereső és az AI-válaszok így tudják, ki írja a blogot, és a `sameAs` hivatkozások összekötik a szerzőt a profiljaival.
  A `BlogPosting` szerzője továbbra is a `/rolam` oldalra mutat, ezért a két adat nem mond ellent egymásnak.

## Átirányítás és törölt posztok (301 / 410)

A blog route (`src/routes/blog/[slug]/+page.server.ts`) csak akkor nézi ezt, ha a kért slughoz nincs poszt. A sorrend: 301, aztán 410, végül 404. Így egy átnevezett poszt soha nem esik 404-be, és egy törölt poszt nem ad téves 301-et.

**1. Két lista, két helyen**

- `REDIRECTS` a `src/lib/data/postRedirects.ts` fájlban: régi slug → új slug. Ide akkor kerül sor, ha egy már publikált poszt új címet kap, és a régi linknek meg kell maradnia. A válasz 301 a `/blog/<új-slug>` címre, így a régi link értéke nem vész el. Üresen indul, csak példasor van benne kommentben, és kézzel kell bővíteni.
- `GONE` a `content/gone.json` fájlban: olyan slugok, amik már voltak publikálva, és végleg törölve lettek. A válasz 410. Ez azt mondja a keresőnek, hogy az oldal nem jön vissza, ezért hamarabb kiveszi, mint egy 404 után. Ezt a lista az admin tölti, kézzel is bővíthető.

**2. Automatikus átnevezés-felismerés**

Ha a fájl neve és a frontmatter `slug` mezője eltér, a régi link magától 301-et kap. Például: a fájl `regi-nev.hu.md`, de a fejlécben `slug: uj-nev` áll. A régi `/blog/regi-nev` címre a válasz 301 a `/blog/uj-nev` címre, és ehhez nem kell a `REDIRECTS` listát szerkeszteni.

Ezt a `renamedTo()` függvény teszi (`src/lib/server/posts.ts`). Az összes posztot végignézi, ezért csak a 404-es útvonalon fut, a normál oldalkiszolgálást nem lassítja.

**3. Törlés az adminból**

Az admin törlése magától beírja a slugot a GONE listába, ha a slughoz már egyetlen nyelvi változat sem maradt. A lista helye: `content/gone.json` (logika: `src/lib/server/gone.ts`).

- Írható lemezen a fájl azonnal frissül, és a régi link a következő kérésre 410-et ad.
- A Vercel lemeze csak olvasható: ott az írás nem hibázik el, de a slug csak a futó példány memóriájában marad. A logban ilyenkor ez a sor jelenik meg: `gone list: ... is not writable`.
- Tartós eredményhez a `content/gone.json` fájlt commitolni kell, és deploy kell hozzá.

**4. Mikor kell deploy a módosításhoz**

- `postRedirects.ts` (`REDIRECTS`): a fájl a build idején bekerül a kódba, futásidőben nem olvassa a szerver. Szerkesztés után tehát deploy (vagy új build) kell. Helyi fejlesztésnél a dev szerver újratöltése elég.
- `content/gone.json`: helyben futásidőben olvassuk, ezért a szerkesztés azonnal látszik. A Vercelen a build idejére beágyazott példány számít, ezért ott commit és deploy kell.
- Átnevezés (fájlnév és `slug` eltérés): a posztokat a szerver futásidőben olvassa a lemezről vagy az API-ból, ezért helyben azonnal működik; a Vercelen a beágyazott példány miatt deploy kell.

Miért éri meg: a régi linkek nem halnak meg, és a kereső pontosan tudja, melyik cím él tovább, és melyik tűnt el végleg.

## Nyitott pontok

### 1. Nyelvspecifikus URL-ek és `hreflang`
Most a hu és az en UGYANAZON az URL-en él, és csak egy cookie dönt. Ezért nincs `hreflang`, a canonical mindkét nyelvre ugyanaz, a sitemap pedig slugonként egy bejegyzést ad.

Miért éri meg: a Google egy URL-hez egy nyelvet tud jól rangsorolni. Amíg a tartalom cookie-tól függ, a magyar és az angol oldal verseng egymással, és a kereső csak az egyik változatot látja. Ez a legnagyobb egyedi SEO-nyereség a listán, és minden más pont rá épül.

### 2. Publikálási súrlódás megszüntetése (Vercel read-only FS)
A Vercel függvényeinek fájlrendszere csak olvasható, ezért az admin ott nem tud posztot menteni; helyette a `/szerkesztes-helyben` magyarázat jön.

Miért éri meg: új tartalom nélkül nincs növekedés. Amíg a publikálás helyben marad, minden szerkesztés kézi munka. Adatbázis vagy git-alapú mentés kell hozzá.

### 3. Speed Insights bekapcsolása és valódi field adat
A kód kész (`process.env.VERCEL === '1'` esetén tölti be), de éles domain nélkül nincs adat.

Miért éri meg: a labor-mérés (hideg cache LCP medián 204 ms) nem a valódi felhasználókat mutatja. Field adat nélkül nem tudjuk, mit érdemes optimalizálni. Deploy után ellenőrizni: `/_vercel/speed-insights/script.js` és a beacon 200-at ad.

### 4. Posztonkénti OG-kártya és `og:image:alt` – kész
Minden poszt saját kártyát kap: `static/og/<slug>.<lang>.jpg`, 1200×630, a poszt címével a site színeiben. A `Seo` komponens `image` propja ezt használja; ha nincs megadva, a régi `static/og-image.jpg` jön. Az `og:image:alt` továbbra is a poszt címe.

A kártyák commitolva vannak, mert a szerveren nincs képgenerálás, és a rajzolás a gép betűtípusait használja. Új poszt vagy új cím után futtatni kell: `npm run og`. Ezt a `npm run build` magától is megteszi (`prebuild`).

A szkript kiírja a létező kártyák listáját a `src/lib/data/og-cards.ts` fájlba. A poszt csak akkor kap saját `og:image`-et, ha a listán szerepel; különben a régi `/og-image.jpg` jön. Így egy kártya nélküli poszt sosem hivatkozik 404-es képre.

Miért éri meg: a személyre szabott kártya emeli a kattintási arányt a Facebookon, LinkedInen és a Slackben, és ez közvetlen forgalom.

### 5. JSON-LD bővítése – kész
A `BlogPosting` most: `headline`, `datePublished`, `dateModified`, `image`, `author` (`name` + `url` a `/rolam` oldalra), `publisher` (`Organization`, név + URL), `mainEntityOfPage`, `inLanguage`. Külön blokkban ott a `BreadcrumbList` (főoldal → blog → poszt).

A `dateModified` a poszt `updated` frontmatter mezőjéből vagy az API `updatedAt` mezőjéből jön. Ha nincs ilyen, akkor a publikálás dátuma, mert a bundle fájlmtime minden deploynál új lenne.

Miért éri meg: a `dateModified`, `publisher`, a szerző `url` mezője és a `BreadcrumbList` teljesebb, gazdagabb találatot ad.

### 6. `lastmod` a statikus sitemap-bejegyzésekre – kész
A `/` és a `/blog` a legutóbbi poszt dátumát kapja, mert posztokat mutat. A `/rolam`, `/projektek`, `/kapcsolat` dátumát kézzel kell frissíteni a `PAGES` listában (`src/routes/sitemap.xml/+server.ts`), amikor a szövegük változik. Szándékosan nem build-dátum: az minden deploynál azt állítaná, hogy minden oldal változott.

Miért éri meg: a kereső ritkábban kúszik újra olyan oldalt, amelyről nem tudja, mikor változott.

A posztbejegyzések `lastmod`-ja már nem a publikálás dátuma, hanem a `modified` (lásd az Elkészült listát). A statikus oldalak dátuma továbbra is kézi.

### 7. Kapcsolódó posztok és tag oldalak
Most nincs belső hivatkozás poszt és poszt között, és a tagek csak szövegek.

Miért éri meg: a belső linkek adják át az értéket az oldalak között, és növelik az oldalon töltött időt. A tag oldalak új belépő pontok lehetnek a keresésből.

### 8. Apró metadata
`twitter:site`, `og:locale:alternate`, `atom:link` az RSS-ben.

Miért éri meg: néhány sor, és pontosabb előnézetet ad a Twitteren és az RSS-olvasókban. Ezt érdemes az 1. ponttal együtt csinálni, mert a `hreflang` és az `og:locale:alternate` ugyanazt a nyelvi szerkezetet használja.

## Korlátok, amiket tudni kell

- Nincs ismert éles domain (`.vercel/project.json` hiányzik, remote csak GitHub), ezért valódi platform-debuggerek és keresési adat nem elérhető.
- `VERCEL=1 npm run build` Windows-on `EPERM` hibával elszáll a symlink miatt (nincs Developer Mode). A sima `npm run build` működik.
- Valódi Safari nincs a gépen; a WebKit csak közelítés.
- Még nem tesztelt: mobil viewport, képernyőolvasó, `prefers-reduced-motion`.
