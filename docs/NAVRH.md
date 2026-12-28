# Osobní doklady: návrh

Stav: **odsouhlaseno 28. 12. 2026, postaveno podle něj.** Rozhodnutí jsou na konci dokumentu.

## K čemu to bude
1. Na první pohled vidět, který doklad koho z rodiny končí a **kdy začít vyřizovat nový**. Den konce platnosti je pozdě.
2. Do dvou klepnutí otevřít sken (letiště, úřad, on-line odbavení).
3. Nemuset na to myslet: připomínka přijde sama.

## Obrazovky

### Přehled (výchozí)
- Souhrn nahoře: kolik dokladů je prošlých, kolik je potřeba začít řešit, kolik je v pořádku.
- Blok **K vyřízení** seřazený podle naléhavosti.
- Pod ním všechny doklady po osobách v kompaktních řádcích, s přepínačem osob, hledáním a sbalením.
- Odkazy, které jdou poslat a přežijí přihlášení: `#prehled`, `#osoba/<id>`, `#doklad/<id>`.

### Detail dokladu
- Časová osa: vydáno → začít vyřizovat → konec platnosti.
- Číslo dokladu skryté, s tlačítky Zobrazit a Kopírovat.
- Tlačítko **Otevřít sken**.
- Kde doklad fyzicky leží (trezor, šuplík, peněženka), poznámka.
- Přidat do kalendáře, Upravit, **Obnovit doklad**.

### Přidat doklad
Krátký formulář: kdo, typ, země, číslo, vydáno, platí do, odkaz na sken, kde leží. Podle typu a data vydání aplikace platnost navrhne (např. 10 let, tlačítkem 5 let), uživatel ji potvrdí podle dokladu. Věk ani datum narození se neukládají.

### Obnova dokladu
„Obnovit“ založí nový doklad a starý přesune do archivu, nic se nemaže. Staré číslo pasu se hodí do formulářů a platné vízum může být ve starém pasu. Mezitím má doklad stav „vyřizuje se“ (podáno dne, vyzvednout dne).

## Typy dokladů a výchozí předstih

| Typ | Platnost | Začít řešit | Proč |
|---|---|---|---|
| Občanský průkaz | do 15 let věku 5 let, 15–70 let 10 let, nad 70 let 35 let | 3 měsíce předem | rezerva na úřad |
| Cestovní pas | do 15 let věku 5 let, jinak 10 let | 10 měsíců předem | řada zemí chce 6 měsíců platnosti navíc a vyřízení na zastupitelském úřadu může trvat až 120 dnů |
| Řidičský průkaz | 10 let | 3 měsíce předem | dřív než 90 dnů před koncem se za výměnu platí |
| Mezinárodní řidičský průkaz | 1 rok (Ženevská úmluva) nebo 3 roky (Vídeňská), nejdéle jako český řidičák | před cestou | |
| Vízum, povolení k pobytu | podle dokladu | 3 měsíce předem | upraví se podle země |
| Průkaz zdravotní pojišťovny | podle dokladu | 1 měsíc předem | |
| Rodný a oddací list, jiné | bez konce | nic | jen rychlý přístup ke skenu |

Typy a předstihy jsou řádky v databázi, takže nový typ přidá uživatel přímo v aplikaci. Předstih jde změnit i u jednoho dokladu.

### Stavy
- 🟢 **v pořádku**
- 🟠 **začít řešit**: nastal den „konec platnosti minus předstih“
- 🔴 **prošlý**
- 🔵 **vyřizuje se**
- ⚪ **doplnit**: není vyplněná platnost (chybějící sken se jen vypíše u dokladu)

U pasu se navíc ukazuje „pro cesty mimo EU počítej jen do …“ (konec minus 6 měsíců).

## Skeny v Dropboxu
Skeny zůstávají v Dropboxu, aplikace je nekopíruje. Jsou tři cesty:

| | Jak to funguje | Pro | Proti |
|---|---|---|---|
| **A. Odkaz do sdílené složky** | u dokladu je odkaz na soubor, otevře se jen tomu, kdo má k rodinné složce v Dropboxu přístup | nejjednodušší, žádné klíče, aplikace se ke skenům sama nedostane | každý, kdo má skeny vidět, potřebuje účet Dropbox a sdílenou složku |
| **B. Napojení na Dropbox** | malá funkce v Supabase s klíčem omezeným na jedinou složku vydá přihlášenému členu rodiny dočasný odkaz (asi 4 hodiny) | sken přímo v aplikaci, nahrání fotky z mobilu, stačí přihlášení Googlem | jednorázové nastavení u Dropboxu, klíč na serveru |
| **C. Veřejný odkaz „kdokoli s odkazem“** | běžné sdílení | nejrychlejší | **nedoporučuju:** kdo odkaz získá, vidí celý pas |

Doporučení: začít **A** a datový model připravit tak, aby šlo přejít na **B** bez přepisování.

Pravidla pro složku:
- Jedna složka jen pro doklady, uvnitř podsložka pro každou osobu.
- Název souboru `typ_platí-do_RRRR-MM`, **bez čísla dokladu**: název souboru bývá vidět v odkazu, historii prohlížeče i ve sdílení.

## Připomínky
Aplikace, kterou je potřeba si pamatovat otevřít, by svůj účel nesplnila.
- **První verze:** tlačítko „Přidat do kalendáře“ založí událost na den **začít vyřizovat**. V názvu je jen osoba a typ, nikdy číslo dokladu.
- **Později podle potřeby:** jednou měsíčně e-mail se souhrnem. Potřebuje službu na rozesílání a plánovanou úlohu.

## Nápady navíc
Seřazeno podle přínosu.
1. **Kontrola cest.** Plánované cesty i to, kdo na ně jede, už v rodinné databázi jsou. Aplikace je porovná s pasy a upozorní: „po návratu bude pas platit jen 4 měsíce“.
2. **Úkoly po výměně.** Nový pas znamená nové číslo na víc místech (víza a pobyty, banka, profily u aerolinek, zaměstnavatel, škola). Po obnově se nabídne seznam k odškrtání.
3. **Vazby mezi doklady.** Vízum nebo povolení k pobytu patří ke konkrétnímu pasu. Když pas končí dřív, je to vidět.
4. **Vyřídit najednou.** Filtr „co se dá vyřídit při příští návštěvě ČR“ podle toho, kde se doklad vyřizuje.
5. **Ztráta dokladu.** Jedna stránka s postupem a kontakty, funkční i bez signálu, bez osobních údajů.
6. **Automatické čtení skenu.** Zatím ne: sken by se posílal další službě a dokladů je málo, ruční opsání trvá minutu.

Doklady k autům (STK, pojištění) sem nepatří, hlídá je Car-log.

## Datový model
Tabulky v rodinném Supabase projektu, předpona `dok_`.

**`dok_typy`**: `id`, `nazev`, `ikona`, `predstih_mesicu`, `platnosti_let` (nabízené délky, první je výchozí), `rezerva_cesta_mesicu` (vyplněno = kontroluje se proti cestám), `bez_konce`, `ukoly_po_vymene`, `postup` (co vzít s sebou a kam jít), `poradi`

**`dok_doklady`**

| Sloupec | Typ | Poznámka |
|---|---|---|
| `id` | uuid | vznikne v prohlížeči, opakované uložení nezaloží druhý záznam |
| `osoba_id` | text | odkaz na existující tabulku osob z Rodinných cest |
| `typ_id` | text | odkaz na `dok_typy` |
| `upresneni` | text | např. skupiny řidičáku, druh víza |
| `zeme` | text | ISO kód |
| `cislo` | text | celé, na stránce skryté za tlačítkem |
| `vydano`, `platnost_do` | date | `platnost_do` prázdné = bez konce nebo chybí, rozliší `bez_konce` |
| `bez_konce` | boolean | |
| `predstih_mesicu` | integer | prázdné = podle typu |
| `stav` | text | `platny`, `vyrizuje_se`, `archiv` |
| `podano`, `vyzvednout` | date | jen u stavu `vyrizuje_se` |
| `umisteni`, `poznamka` | text | |
| `nahrazuje_id` | uuid | předchozí doklad |
| `patri_k_id` | uuid | vízum → pas |
| `upravil`, `upraveno` | text, timestamptz | doplní databáze, z prohlížeče nejde podvrhnout |

**`dok_soubory`**: `id`, `doklad_id`, `popis` (přední strana, zadní strana), `url`, `cesta`, `poradi`

**`dok_ukoly`**: `id`, `doklad_id`, `text`, `hotovo` (úkoly po výměně)

Barva stavu ani „začít řešit“ se neukládají, počítají se z dat ve `vypocty.js`.

## Bezpečnost
- Přístup jen pro členy rodiny (`je_clen()`), hlídá to databáze, ne stránka.
- **Rodné číslo se neukládá.** Kdo ho potřebuje, najde ho na skenu.
- V repozitáři, v názvech událostí v kalendáři ani v záznamech přístupů nejsou čísla dokladů.
- Ukázka `?demo` běží v paměti na smyšlené rodině.
- Odkaz na sken se přijme jen z `dropbox.com` a upozorní, když vypadá jako veřejný.

## Jak se to postaví
Statická stránka bez buildu na GitHub Pages, data a přihlášení v Supabase, stejně jako ostatní rodinné aplikace.
`index.html`, `styles.css`, `app.js`, `vypocty.js` (výpočty bez stránky, s testy), `uloziste.js` (Supabase nebo paměť), `demo.js`, `supabase/schema.sql`.
V záhlaví odkaz „← Rozcestník“, na Rozcestníku nová dlaždice a karta v Dokumentaci.

Doklad, skeny, archivace starého a úkoly se ukládají najednou databázovou funkcí `dok_uloz`, takže obnova nemůže zůstat napůl.

## Rozhodnuto
1. **Kdo co vidí:** celá rodina všechno.
2. **Číslo dokladu:** celé, skryté za tlačítkem, s kopírováním. Rodné číslo se neukládá, zápis s lomítkem odmítne formulář i databáze.
3. **Skeny:** odkaz na soubor v Dropboxu. Napojení na Dropbox (cesta B) může přijít později.
4. **Naplnění:** údaje ze skenů opíše Claude, uživatel je zkontroluje.

Odloženo: „Vyřídit najednou“, stránka „Ztráta dokladu“ (kontakty je potřeba ověřit na stránkách úřadů), měsíční e-mail.

## Zdroje pravidel
Ověřeno 28. 12. 2026 přes vyhledávač. Samotné stránky úřadů nešly z vývojového prostředí otevřít, před spuštěním je potřeba je projít.
- Platnost občanského průkazu: [zákon 269/2021 Sb.](https://e-sbirka.gov.cz/sb/2021/269?zalozka=text), § 33
- Platnost pasu a lhůta 120 dnů na zastupitelském úřadu: [Ministerstvo zahraničních věcí](https://mzv.gov.cz/jnp/cz/cestujeme/jak_resit_situace_v_zahranici/vystaveni_cestovniho_pasu_pripsani.html)
- Mezinárodní řidičský průkaz: [Portál veřejné správy](https://portal.gov.cz/sluzby-vs/S94)
- Řidičský průkaz, 10 let a výměna nejdříve 90 dnů před koncem: jen z tisku ([Deník](https://www.denik.cz/ekonomika/ridicsky-prukaz-vymena.html)). Připravuje se prodloužení na 15 let, ověřit.
- Od 1. 1. 2027 má platit [novela o osobních dokladech](https://mv.gov.cz/novela-zavadi-prakticke-novinky-v-oblasti-osobnich-dokladu), ověřit dopad.
- Pravidlo 6 měsíců u pasu je obecná zvyklost řady zemí, konkrétní země se liší.
