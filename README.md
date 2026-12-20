# TourDeBeer V2

[Otvoriť aplikáciu](https://synysha.github.io/TourDeBeer/) · [Pôvodná verzia](https://synysha.github.io/pivny-ucet/)

Mobilná webová aplikácia na skupinové a individuálne účty, hodnotenie zastávok, mapu túry a degustáciu plechoviek. Vychádza z [verzie pivny-ucet z revízie d720e99](https://github.com/synysha/pivny-ucet/tree/d720e99cb104b8174146aa03efae65764611f39b).

## Prvé spustenie

- **Ukážka** obsahuje vzorový účet a dva ročníky. Úpravy zostávajú v tomto prehliadači.
- V **Nastaveniach → Miestnosť → Vytvoriť kópiu V1** môžeš na vlastnom zariadení zadať kód pôvodnej miestnosti. Aplikácia iba prečíta údaje a pripojené fotky. V prehliadači uloží samostatnú pracovnú kópiu a pôvodný stav. Úpravy kópie sa nesynchronizujú s V1 ani so spoločnými miestnosťami.
- V otvorenej kópii si cez **Nastavenia → Miestnosť → Záloha V1 s fotkami** stiahni pôvodný stav vo formáte JSON. Záloha obsahuje aj osobné účty a nastavenia. Uchovávaj ju v súkromí. Vymazaním údajov webu sa odstránia aj lokálne kópie a zálohy v prehliadači.
- Pre spoločné skúšanie otvor **Spoločná miestnosť V2** a použi nový, ťažko uhádnuteľný kód. Odkaz a QR kód sprístupnia miestnosť ďalším účastníkom. Pri individuálnom účte alebo hodnotení si najprv vyber svoje meno.
- **Export skupiny V2** je súbor so skupinovými údajmi bez individuálnych účtov a fotiek.

## Uloženie a prístup

V2 používa vlastné kľúče v localStorage a databázu IndexedDB `TourDeBeer-V2`. Spoločné miestnosti používajú rovnaký projekt Firebase ako V1, so samostatnými cestami `rooms/V2_<kód>` a `photos/V2_<kód>`. V1 používa kódy s malými písmenami. Oddelenie ciest chráni pred neúmyselným prepísaním V1 pri používaní V2. Kto pozná kód alebo odkaz, môže čítať aj upravovať údaje. Administrátorský PIN obmedzuje ovládanie v aplikácii. Nepoužívaj citlivé údaje ani heslá z iných služieb.

## Lokálne spustenie

Z koreňa repozitára spusti `python3 -m http.server 8080` a otvor [localhost](http://localhost:8080/). Ide o statickú aplikáciu s modulmi JavaScript. GitHub Pages publikuje koreň vetvy `main`. Pripojenie je potrebné pre mapové podklady OpenStreetMap, spoločné miestnosti a import z V1.

Mapu zobrazuje Leaflet. Ikony pochádzajú z Lucide, písma sú Inter a Manrope. Licencie knižníc a písiem sú uložené v `assets`. QR kód používa knižnicu QRCode od Kazuhika Araseho.
