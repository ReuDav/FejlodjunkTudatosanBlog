# Vercel deploy – ellenőrzőlista

Állapot: 2026-12-15. A kód kész, az éles deploy előtti teendők listája.

## 1. Előfeltétel: push

- A `main` ág 17 commit-tal előrébb van, mint az `origin/main`. A Vercel a GitHub repóból épít, ezért előbb `git push origin main` kell.
- A `.env` és a `content/media/` nincs a repóban (helyes). A posztok és a `content/gone.json` igen, azok bekerülnek a buildbe.

## 2. Vercel projekt beállítások

A repó gyökerében nincs `vercel.json`, és nem is kell: a SvelteKit-et a Vercel magától felismeri, az adaptert a `VERCEL=1` környezeti változó alapján a `svelte.config.js` választja.

| Beállítás | Érték |
| --- | --- |
| Framework Preset | SvelteKit (automatikus) |
| Root Directory | a repó gyökere |
| Install Command | `npm install` (alapértelmezett) |
| Build Command | `npm run build` (alapértelmezett) |
| Output Directory | automatikus (`.vercel/output`) |
| Production Branch | `main` |
| Node.js Version | 24.x (`package.json` `engines` mezője rögzíti) |

A `prebuild` minden buildnél lefuttatja a `scripts/og-cards.mjs`-t. Ez a `sharp` csomagot használja, ami `devDependencies`-ben van; a Vercel a buildhez a dev függőségeket is telepíti, ezért ez rendben van.

## 3. Környezeti változók

A Vercel projekt Settings → Environment Variables menüjében. A Production és a Preview környezetre is ugyanaz kell.

| Név | Kell? | Mire való |
| --- | --- | --- |
| `BLOG_API_URL` | csak ha a Railway API-t használod | A `fejlodjunktudatosanapi/` címe, pl. `https://<szolgáltatás>.up.railway.app` |
| `BLOG_API_TOKEN` | csak ha a Railway API-t használod | A Railway API tokene, ugyanaz, mint a helyi `.env`-ben (Érzékeny / Sensitive) |

Ami nem kell a Vercelre:

- `ADMIN_PASSWORD`, `AUTH_SECRET`: a Vercelen nincs írható lemez, ezért a `/admin` minden kérésre a `/szerkesztes-helyben` oldalra irányít (303). Az admin csak a helyi gépen működik.
- `ORIGIN`: a nyilvános űrlap már nincs (a nyelvválasztó link), az admin pedig átirányít. A SvelteKit a kérés URL-jéből állítja az origin-t.
- `CONTENT_DIR`, `MEDIA_DIR`: a Vercelen a buildbe ágyazott posztok és a `content/gone.json` számítanak, a feltöltött képek pedig az API-ból jönnek.

Ha a `BLOG_API_URL` és a `BLOG_API_TOKEN` üres:

- csak a repóban lévő posztok látszanak (jelenleg 3 magyar + 3 angol),
- a korábban helyben feltöltött képek (`content/media/`) nem érhetők el, mert az a mappa nincs a repóban. A posztok most nem hivatkoznak `/media/...` képre, tehát ez így nem okoz hibát.

A Railway API-nak nyilvánosan elérhetőnek kell lennie a Vercel függvényeiből (kimenő HTTPS kérés). A `BLOG_API_URL` végén ne legyen `/`.

## 4. Domain

1. Vercel → Project → Settings → Domains → Add Domain.
2. A felület kiírja a DNS rekordokat (csúcsdomainnél `A` rekord, `www`-nél `CNAME`). Ezeket a domain szolgáltatójánál kell felvenni. A pontos értékeket mindig a Vercel panelről kell kimásolni, mert azok változhatnak.
3. Állítsd be az elsődleges domain-t (pl. `fejlodjunktudatosan.hu`) és a másik domain átirányítását (pl. `www` → csúcsdomain, 308-cal). A HTTPS tanúsítványt a Vercel automatikusan kiadja.
4. Ha a domain beállt, **nem kell kódot módosítani**: a canonical, a `hreflang`, a sitemap, az RSS és a `robots.txt` mind a kérés URL-jéből számolja az abszolút címet.

Amíg nincs egyedi domain, a `*.vercel.app` cím is működik, de a canonical és a sitemap linkek arra a címre mutatnak. A keresőnek az egyedi domain jobb.

## 5. Deploy utáni ellenőrzés

A deploy után a saját domainen (a `VERCEL=1` miatt a helyi ellenőrzés nem fedi le az éles útvonalakat). A canonical, a `hreflang`, a sitemap és az RSS automatikus ellenőrzése egy paranccsal:

```
npm run check:live -- https://<domain>
```

A script kilépési kódja 1, ha bármelyik ellenőrzés hibás. A kézi ellenőrzések ugyanígy:

- `curl -sI https://<domain>/` → 200, `content-security-policy` fejléc megvan.
- `curl -sI https://<domain>/en` → 200; a HTML-ben `<html lang="en"`, a canonical önmagára mutat.
- `curl -sI https://<domain>/admin` → 303 a `/szerkesztes-helyben` oldalra.
- `curl -s https://<domain>/sitemap.xml` → 21 `<url>` (a jelenlegi posztokkal), mindegyikben ott a `hreflang="hu"`, `hreflang="en"` (ha van fordítás) és `x-default`.
- `curl -sI "https://<domain>/rss.xml?lang=en"` → 301 a `https://<domain>/en/rss.xml` címre; a két feed 200.
- `curl -sI https://<domain>/en/blog/conscious-development` → 200; fordítás nélküli posztnál a `/en/blog/<slug>` → 302 a magyar URL-re (ehhez ideiglenesen kell egy csak magyar poszt).
- Egy poszt képe: `https://<domain>/og/<slug>.hu.jpg` → 200, és a képen ott a cím. A kártyákat a Vercel buildje Linuxon generálja újra, más betűtípusokkal; ha a szöveg hiányzik vagy eltér, a megoldás a `prebuild` kihagyása vagy a kártyák generálásának kikapcsolása a Vercelen (pl. `OG_CARDS=0` kapcsolóval, ha kell).
- `curl -sI https://<domain>/media/<egy feltöltött kép>` → 200, ha a Railway API be van állítva.
- Ha a Railway API be van állítva, egy API-s poszt (pl. `railway-api-mogott`) is 200 mindkét nyelven.

## 6. Speed Insights

1. Vercel → Project → Speed Insights → Enable.
2. Deploy után a böngésző hálózati panelén vagy `curl -sI https://<domain>/_vercel/speed-insights/script.js` → 200.
3. Az adat néhány látogató után jelenik meg; ez a field adat, amit eddig nem lehetett mérni.

## 7. Search Console

1. Tulajdonjog igazolása a domain szolgáltatójánál (DNS TXT rekord) vagy a Vercel domain beállításánál.
2. `https://<domain>/sitemap.xml` beküldése.
3. A tulajdonjog igazolása után lehet a `hreflang` és a canonical hibákat ellenőrizni (Oldalak → URL-ellenőrzés).

## 8. Visszaállítás és karbantartás

- Vercel → Deployments → a korábbi jó deploy mellett **Instant Rollback**. Új kódhoz nem kell a helyi build.
- A `content/posts` és a `content/gone.json` a buildbe ágyazódik: új poszt vagy új gone bejegyzés után commit és deploy kell. A Railway API-s posztok futásidőben jönnek, azokhoz nem kell deploy.
- Windows-on a helyi Vercel build: `npm run build:vercel` (a sima `VERCEL=1 npm run build` a symlink miatt `EPERM`-mel elszáll). Ez csak helyi ellenőrzésre kell; a Vercel Linuxon épít, ott nem játszik.

## 9. Ismert korlátok

- Az admin a Vercelen nem működik (csak olvasható lemez). A szerkesztés helyben történik, az API-s posztok pedig a Railway API-n keresztül.
- A Vercel buildje újragenerálja a `static/og/*.jpg` kártyákat; a betűtípus a Linux build image-től függ. A deploy után ellenőrizni kell egy kártyát.
- Nincs `.vercel/project.json`, tehát a projektet a Vercel panelen kell létrehozni és a GitHub repóhoz kötni.
