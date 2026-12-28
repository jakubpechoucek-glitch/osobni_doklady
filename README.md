# Osobní doklady

Rodinná evidence osobních dokladů: kdy co končí, kdy začít vyřizovat nový a rychlá cesta ke skenu.

- [Web](https://jakubpechoucek-glitch.github.io/osobni_doklady/) (přihlášení přes Rozcestník)
- [Ukázka se smyšlenou rodinou](https://jakubpechoucek-glitch.github.io/osobni_doklady/?demo)
- [Návrh a rozhodnutí](docs/NAVRH.md), [průběh](PROGRESS.md)

## Soubory
| Soubor | K čemu |
|---|---|
| `index.html`, `styles.css`, `app.js` | stránka, vzhled, obrazovky |
| `vypocty.js` | platnosti, předstih, kontrola cest a odkazů, bez práce se stránkou |
| `uloziste.js` | ukládání do Supabase, v ukázce do paměti |
| `demo.js` | smyšlená rodina pro `?demo` |
| `supabase/schema.sql` | tabulky `dok_*`, pravidla přístupu, výchozí typy |
| `tests/` | testy výpočtů, spustí se `node --test` |

Přihlášení a knihovna Supabase se berou z `/rozcestnik/`. Při každé změně JS nebo CSS zvyš `?v=` v `index.html`.

## Soukromí
Repozitář je veřejný. Skutečné údaje, čísla dokladů ani skeny do něj nepatří, žijí jen v databázi za přihlášením a v soukromém Dropboxu.
