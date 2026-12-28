// Výpočty kolem platnosti dokladů. Žádná práce se stránkou, aby šly testovat:
//   node --test
// Data jsou všude texty RRRR-MM-DD, počítá se v UTC, aby výsledek nezávisel na letním čase.
(function (root, tovarna) {
  if (typeof module === "object" && module.exports) module.exports = tovarna();
  else root.Vypocty = tovarna();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const DEN = 86400000;
  const naCas = (iso) => { const [r, m, d] = iso.split("-").map(Number); return Date.UTC(r, m - 1, d); };
  const naISO = (cas) => new Date(cas).toISOString().slice(0, 10);

  // Dnešek podle hodin v zařízení (ne UTC, jinak by se po půlnoci ukazoval včerejšek).
  function dnesISO(ted) {
    const d = ted || new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  const dnuMezi = (od, doKdy) => Math.round((naCas(doKdy) - naCas(od)) / DEN);
  const pridejDny = (iso, n) => naISO(naCas(iso) + n * DEN);

  // Posun o měsíce; 31. 3. minus 1 měsíc = 28. (29.) 2., ne 3. 3.
  function pridejMesice(iso, n) {
    const [r, m, d] = iso.split("-").map(Number);
    const poradi = r * 12 + (m - 1) + n;
    const rok = Math.floor(poradi / 12), mes = poradi - rok * 12;
    const posledni = new Date(Date.UTC(rok, mes + 1, 0)).getUTCDate();
    return naISO(Date.UTC(rok, mes, Math.min(d, posledni)));
  }

  // Počet celých měsíců mezi dvěma dny (od <= do).
  function mesicuMezi(od, doKdy) {
    const [r1, m1] = od.split("-").map(Number), [r2, m2] = doKdy.split("-").map(Number);
    let n = (r2 - r1) * 12 + (m2 - m1);
    if (n > 0 && pridejMesice(od, n) > doKdy) n--;
    return n;
  }

  const datum = (iso) => { if (!iso) return ""; const [r, m, d] = iso.split("-").map(Number); return `${d}. ${m}. ${r}`; };
  const sklonuj = (n, jeden, dva, pet) => `${n} ${n === 1 ? jeden : n >= 2 && n <= 4 ? dva : pet}`;
  const dni = (n) => sklonuj(n, "den", "dny", "dní");
  const mesice = (n) => sklonuj(n, "měsíc", "měsíce", "měsíců");
  const roky = (n) => sklonuj(n, "rok", "roky", "let");

  // Doba od–do slovy: do 90 dnů ve dnech, do 2 let v měsících, dál v letech (vždy zaokrouhleno dolů).
  function dobaSlovy(od, doKdy) {
    const d = dnuMezi(od, doKdy);
    if (d <= 90) return dni(d);
    const m = mesicuMezi(od, doKdy);
    return m < 24 ? mesice(m) : roky(Math.floor(m / 12));
  }

  const predstih = (doklad, typ) => doklad.predstih_mesicu != null ? doklad.predstih_mesicu : (typ && typ.predstih_mesicu) || 0;

  // Den, od kterého je čas začít vyřizovat nový doklad.
  function zacitResit(doklad, typ) {
    return doklad.platnost_do ? pridejMesice(doklad.platnost_do, -predstih(doklad, typ)) : null;
  }

  // Pro cesty: pas s rezervou 6 měsíců je prakticky použitelný jen do konce minus 6 měsíců.
  function pouzitelnyNaCesty(doklad, typ) {
    const r = typ && typ.rezerva_cesta_mesicu;
    return doklad.platnost_do && r ? pridejMesice(doklad.platnost_do, -r) : null;
  }

  // Stav dokladu. Doklad platí i v poslední den platnosti.
  //   kod: archiv | vyrizuje | prosly | resit | chybi | ok
  const PORADI = { prosly: 0, resit: 1, vyrizuje: 2, chybi: 3, ok: 4, archiv: 5 };
  function stav(doklad, typ, dnes) {
    const hotovo = (kod, text) => ({ kod, text, poradi: PORADI[kod] });
    if (doklad.stav === "archiv") return hotovo("archiv", "v archivu");
    if (doklad.stav === "vyrizuje_se") return hotovo("vyrizuje", "vyřizuje se");
    if (doklad.bez_konce) return hotovo("ok", "bez konce");
    if (!doklad.platnost_do) return hotovo("chybi", "doplnit platnost");
    if (doklad.platnost_do < dnes) {
      return hotovo("prosly", "prošlý " + dobaSlovy(doklad.platnost_do, dnes));
    }
    const zbyva = doklad.platnost_do === dnes ? "končí dnes" : "zbývá " + dobaSlovy(dnes, doklad.platnost_do);
    return hotovo(zacitResit(doklad, typ) <= dnes ? "resit" : "ok", zbyva);
  }

  // Nejnaléhavější první: podle stavu, pak podle konce platnosti (bez konce nakonec).
  function serad(doklady, typy, dnes) {
    const klic = (d) => [stav(d, typy[d.typ_id], dnes).poradi, d.platnost_do || "9999-99-99"];
    return [...doklady].sort((a, b) => {
      const x = klic(a), y = klic(b);
      return x[0] - y[0] || (x[1] < y[1] ? -1 : x[1] > y[1] ? 1 : 0);
    });
  }

  function souhrn(doklady, typy, dnes) {
    const s = { prosly: 0, resit: 0, vyrizuje: 0, chybi: 0, ok: 0, archiv: 0 };
    doklady.forEach((d) => { s[stav(d, typy[d.typ_id], dnes).kod]++; });
    return s;
  }

  // Kontrola plánovaných cest proti cestovním dokladům (typy s vyplněnou rezervou pro cesty).
  // cesty: [{ id, nazev, od, do, osoby: [id] }]. Vrací jen cesty, u kterých je co řešit.
  function zkontrolujCesty(cesty, doklady, typy, dnes) {
    const nalezy = [];
    cesty.forEach((c) => {
      if (!c.do || c.do < dnes) return;
      c.osoby.forEach((osoba) => {
        const moje = doklady.filter((d) => d.osoba_id === osoba && d.stav !== "archiv");
        const pridej = (vaha, text, doklad) => nalezy.push({ cesta: c, osoba_id: osoba, vaha, text, doklad_id: doklad ? doklad.id : null });

        // Pas: rozhoduje ten, který platí nejdéle.
        const pasy = moje.filter((d) => d.typ_id === "pas").sort((a, b) => (a.platnost_do || "") < (b.platnost_do || "") ? 1 : -1);
        const pas = pasy[0];
        if (!pas) pridej("info", "pas není v evidenci, platnost nejde ověřit", null);
        else if (!pas.platnost_do) pridej("info", "u pasu chybí platnost", pas);
        else if (pas.platnost_do < c.do) pridej("vazne", "pas skončí dřív než cesta, " + datum(pas.platnost_do), pas);
        else {
          const rezerva = (typy.pas && typy.pas.rezerva_cesta_mesicu) || 0;
          if (rezerva && pas.platnost_do < pridejMesice(c.do, rezerva)) {
            pridej("pozor", `po návratu bude pas platit už jen ${dobaSlovy(c.do, pas.platnost_do)}, řada zemí chce aspoň ${rezerva}`, pas);
          }
        }

        // Víza a povolení k pobytu, která dnes platí a během cesty (nebo před ní) skončí.
        moje.forEach((d) => {
          const t = typy[d.typ_id];
          if (d.typ_id === "pas" || !t || t.rezerva_cesta_mesicu == null || !d.platnost_do) return;
          if (d.platnost_do >= dnes && d.platnost_do < c.do) {
            pridej("pozor", `${t.nazev.toLowerCase()} skončí před návratem, ${datum(d.platnost_do)}`, d);
          }
        });
      });
    });
    const vaha = { vazne: 0, pozor: 1, info: 2 };
    return nalezy.sort((a, b) => vaha[a.vaha] - vaha[b.vaha] || (a.cesta.od < b.cesta.od ? -1 : a.cesta.od > b.cesta.od ? 1 : 0));
  }

  // Odkaz na sken: jen Dropbox, a upozornění na věci, které by mohly prozradit doklad.
  function zkontrolujOdkaz(url, cislo) {
    const text = (url || "").trim();
    if (!text) return { ok: true, varovani: [] };
    let u;
    try { u = new URL(text); } catch (e) { return { ok: false, chyba: "Tohle není platný odkaz.", varovani: [] }; }
    if (u.protocol !== "https:" || !/^(www\.)?dropbox\.com$/.test(u.hostname)) {
      return { ok: false, chyba: "Odkaz musí vést na https://www.dropbox.com.", varovani: [] };
    }
    const varovani = [];
    if (/^\/(s|sh|scl)\//.test(u.pathname)) {
      varovani.push("Tohle je sdílený odkaz. Ověř v Dropboxu, že ho otevřou jen pozvaní lidé, ne kdokoli s odkazem.");
    }
    let cesta = u.pathname;
    try { cesta = decodeURIComponent(u.pathname); } catch (e) { /* necháme zakódovanou */ }
    const c = (cislo || "").replace(/\s/g, "");
    if (c.length >= 5 && cesta.replace(/\s/g, "").includes(c)) {
      varovani.push("V názvu souboru je číslo dokladu. Lepší je soubor přejmenovat.");
    }
    return { ok: true, varovani };
  }

  // Rodné číslo do aplikace nepatří (poznáme zápis s lomítkem).
  const jeRodneCislo = (text) => /\b\d{6}\s*\/\s*\d{3,4}\b/.test(text || "");

  // Událost „začít vyřizovat“ do Google Kalendáře. Číslo dokladu se do ní nikdy nedává.
  function odkazDoKalendare({ osoba, typ, doklad, adresa, dnes }) {
    const od = zacitResit(doklad, typ);
    if (!od) return null;
    const den = od > dnes ? od : pridejDny(dnes, 1);
    const p = new URLSearchParams({
      action: "TEMPLATE",
      text: `Vyřídit nový doklad: ${osoba}, ${typ.nazev.toLowerCase()}`,
      dates: den.replace(/-/g, "") + "/" + pridejDny(den, 1).replace(/-/g, ""),
      details: `Současný doklad platí do ${datum(doklad.platnost_do)}.\n${adresa}`,
    });
    return { den, url: "https://calendar.google.com/calendar/render?" + p.toString() };
  }

  return {
    dnesISO, dnuMezi, pridejDny, pridejMesice, mesicuMezi, datum, dobaSlovy, mesice, roky,
    predstih, zacitResit, pouzitelnyNaCesty, stav, serad, souhrn, zkontrolujCesty,
    zkontrolujOdkaz, jeRodneCislo, odkazDoKalendare,
  };
});
