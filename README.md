# Official VMB Coin ($VMB)

Very Much Bullish. Bence saját coinja és napi szerencsekereke.

- **$VMB**: Solana memecoin a pump.fun-on. A contract cím (CA) a `config.js` fájlban van.
- **Az oldal**: naponta egy ingyenes pörgetés Solana címenként. Nincs befizetés, nincs vásárlás. A nyereményt te fizeted ki az ajándéktárcából.
- **Nincs szerver, nincs adatbázis, nincs kulcs az oldalon.** Sima statikus oldal GitHub Pages-en.

## Hogyan sorsol a kerék

Az eredmény a játékos címéből és a mai napból jön ki:

```
SHA-256("OFFICIAL-VMB|v1|" + cím + "|" + nap)     nap = YYYY-MM-DD, budapesti idő
```

A hash első 6 bájtja egy 0 és 1 közötti szám, ez választja ki a szeletet. Minden szelet pontosan akkora a keréken, mint az esélye. Ebből két dolog következik:

- Ugyanaz a cím ugyanazon a napon mindig ugyanazt kapja, a frissítés vagy az újrapróbálás nem segít.
- Bárki újra tudja számolni, te is: erre való a **Bence pult** az oldal alján.

A kód: [assets/draw.js](assets/draw.js). Teszt: `node tools/check.mjs`.

## Kifizetés

1. A nyertes kimásolja a kifizetési kérést az oldalról és elküldi neked (Slack, e-mail).
2. A kérésben lévő **Ellenőrzés** link megnyitja a Bence pultot kitöltve: megmutatja, mennyi jár és mi az ellenőrző kód.
3. Ha az összeg és a kód egyezik, és erre a címre erre a napra még nem fizettél: a tárcádban (Solflare) **Send**, **VMB**, beilleszted a címet és az összeget, jóváhagyod.
4. Vezess egy egyszerű listát (nap, cím, összeg, tranzakció), például egy táblázatban, hogy semmit ne fizess ki kétszer.

Jó szokások:

- Csak ismerős embereknek fizess. Egy ember több címmel többször is pörgethet, ezt csak te tudod kiszűrni.
- Jövőbeli napra szóló kérést soha ne fizess ki, a régieket (pl. egy hétnél régebbit) nyugodtan elutasíthatod.
- Minden kifizetés kevés SOL-t is visz díjra, és ha a nyertesnek még nincs VMB számlája, kb. 0,002 SOL számlanyitást is. Tarts a tárcában egy kis SOL tartalékot.

## Beállítás: `config.js`

| Mező | Mire jó |
| --- | --- |
| `mint` | A coin CA-ja. Ha üres, az oldal azt írja: hamarosan indul. |
| `prizeWallet` | A tárca publikus címe, amiből fizetsz. |
| `rpcUrl` | Opcionális. Ha megadsz egy Solana RPC címet (pl. ingyenes Helius kulcs, a kulcsot korlátozd a saját domainedre), az oldal kiírja az élő nyereményalapot. A nyilvános `api.mainnet-beta.solana.com` böngészőből nem működik. |
| `giftTitle`, `giftMessage`, `giftFrom` | Az ajándéküzenet a lap tetején. Nyugodtan írd át. |
| `segments` | A kerék szeletei sorrendben: felirat, nyeremény, súly. A súly egyben az esély és a szelet mérete. |

A nyereménytábla hangolása: futtasd a `node tools/check.mjs` parancsot, kiírja a várható kifizetést pörgetésenként. Ökölszabály: **nyereményalap / várható kifizetés = ennyi pörgetést bír ki a készlet.** Az alap táblánál ez kb. 13 350 VMB pörgetésenként.

Ha módosítod a szeleteket, a már kiadott kérések eredménye is változik (mert ugyanaz a hash más szeletre mutat). Ezért a táblát napváltáskor módosítsd, és előtte fizesd ki a nyitott kéréseket.

Egyéb parancsok:

```bash
python3 -m http.server 8642        # helyi előnézet: http://localhost:8642
node tools/check.mjs               # a sorsolás tesztje és a várható érték
node tools/build-assets.mjs        # logó és banner újragenerálása (rsvg-convert kell hozzá)
```

## Az ajándéktárca és a saját tárcád

A borítékban az ajándéktárca recovery phrase-e (seed phrase) van. Az ajándéktárca Solflare-ben készült: a Solflare appban (solflare.com) a meglévő tárca importálásával, **recovery phrase**-zel tudod megnyitni. Phantomba is importálható.

Mivel a seed phrase-t más is látta, érdemes mindent átköltöztetni egy csak általad ismert tárcába:

1. Hozz létre egy új tárcát (Solflare vagy Phantom) saját, új recovery phrase-zel. Ne egy új számlát a meglévő tárca alatt, mert annak ugyanaz a phrase-e. Az új szavakat írd le papírra, és tartsd offline.
2. A pump.fun-on lépj be az ajándéktárcával, és a coin beállításainál ruházd át a coin tulajdonjogát (ownership transfer) az új címedre.
3. A creator fee címzettjét is állítsd az új címedre. **Ezt a pump.fun szabálya szerint indulás után csak egyszer lehet módosítani**, ezért csak a végleges címedre állítsd.
4. Utald át a VMB-t és a SOL-t az új tárcába (hagyj egy kevés SOL-t az utolsó utaláshoz).
5. Írd át a `prizeWallet` mezőt a `config.js`-ben az új címre, és pushold.

Seed phrase és privát kulcs soha ne kerüljön ebbe a repóba, chatbe, képernyőképre vagy bármilyen weboldalra.

## Domain és GitHub Pages

Az oldal a **https://officialvmb.com** címen fut, GitHub Pages-ről, a `main` ág gyökeréből. A domain a repóban lévő `CNAME` fájlból tudja, hova tartozik. Ellenőrizni a **Settings**, **Pages** alatt tudod.

A domain a GoDaddy-nél van regisztrálva, ezek a DNS rekordjai:

| Típus | Név | Érték |
| --- | --- | --- |
| A | @ | 185.199.108.153 |
| A | @ | 185.199.109.153 |
| A | @ | 185.199.110.153 |
| A | @ | 185.199.111.153 |
| CNAME | www | `<github-neved>.github.io` |

Repó-átruházás után a `www` CNAME értékét írd át a saját `<github-neved>.github.io` címedre, az `A` rekordok maradnak. Ha a Pages beállításainál az egyedi domain kiürülne, írd vissza: `officialvmb.com`, és pipáld be az **Enforce HTTPS** opciót.

A domain egy évre van kifizetve. A GoDaddy-ben állítsd be magadnak, hogy megújítod-e (auto-renew).

## Fair play

- A pörgetés ingyenes, nincs tét, ezért nem szerencsejáték. **Ne tegyél a kerékhez befizetést (tétet)**: azzal Magyarországon engedélyköteles szerencsejáték lenne.
- A $VMB vicc-coin. Ne ígérj senkinek árfolyamot, hozamot vagy ütemtervet.
