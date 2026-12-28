// Obrazovky aplikace Osobní doklady. Výpočty jsou ve vypocty.js, ukládání v uloziste.js.
(function () {
  "use strict";
  const V = window.Vypocty;
  const $ = (s, kde) => (kde || document).querySelector(s);
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const DEMO = new URLSearchParams(location.search).has("demo");

  let ulozeni = null, data = null, typy = {}, osoby = {}, jmenoUctu = "";
  let nactenoV = 0;
  const filtr = { text: "", stav: null };
  const sbalene = new Set();
  const dnes = () => V.dnesISO();
  const stavD = (d) => V.stav(d, typy[d.typ_id], dnes());
  const najdi = (id) => data.doklady.find((d) => d.id === id);
  const skeny = (id) => data.soubory.filter((s) => s.doklad_id === id).sort((a, b) => a.poradi - b.poradi);
  const aktivni = () => data.doklady.filter((d) => d.stav !== "archiv");

  // ---------- Země ----------
  const KODY = ("AD AE AF AG AI AL AM AO AR AT AU AW AZ BA BB BD BE BF BG BH BI BJ BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CU CV CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FM FR GA GB GD GE GH GM GN GQ GR GT GW GY HK HN HR HT HU ID IE IL IN IQ IR IS IT JM JO JP KE KG KH KI KM KN KP KR KW KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MO MR MT MU MV MW MX MY MZ NA NE NG NI NL NO NP NR NZ OM PA PE PG PH PK PL PS PT PW PY QA RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SY SZ TD TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VN VU WS XK YE ZA ZM ZW").split(" ");
  let nazvyZemi = null;
  try { nazvyZemi = new Intl.DisplayNames(["cs"], { type: "region" }); } catch (e) { /* starší prohlížeč ukáže kód */ }
  const zeme = (kod) => { try { return (nazvyZemi && nazvyZemi.of(kod)) || kod; } catch (e) { return kod; } };

  // ---------- Drobnosti pro vykreslení ----------
  const stitek = (d) => { const s = stavD(d); return `<span class="stitek s-${s.kod}">${esc(s.text)}</span>`; };
  const nazevTypu = (d) => (typy[d.typ_id] || { nazev: d.typ_id }).nazev;
  const jmeno = (id) => (osoby[id] || { jmeno: id }).jmeno;
  const ikona = (d) => (typy[d.typ_id] || { ikona: "📄" }).ikona;
  const plny = (d) => `${jmeno(d.osoba_id)}, ${nazevTypu(d).toLowerCase()}`;

  function podtext(d) {
    const casti = [];
    if (d.stav === "vyrizuje_se") casti.push(d.vyzvednout ? "vyzvednout " + V.datum(d.vyzvednout) : d.podano ? "podáno " + V.datum(d.podano) : "žádost podaná");
    else if (d.platnost_do) casti.push((d.platnost_do < dnes() ? "skončil " : "platí do ") + V.datum(d.platnost_do));
    if (d.upresneni) casti.push(esc(d.upresneni));
    if (d.zeme && d.zeme !== "CZ") casti.push(esc(zeme(d.zeme)));
    if (!skeny(d.id).length && d.stav !== "archiv") casti.push("bez skenu");
    return casti.join(" · ");
  }

  const radek = (d, sOsobou) => `<a class="radek" href="#doklad/${esc(d.id)}">
    <span class="ik" aria-hidden="true">${esc(ikona(d))}</span>
    <span class="tx"><b>${esc(sOsobou ? plny(d) : nazevTypu(d))}</b><span>${podtext(d)}</span></span>${stitek(d)}</a>`;

  function hlaska(text, chyba) {
    const h = $("#hlaska");
    h.textContent = text; h.className = "hlaska" + (chyba ? " chyba" : ""); h.hidden = false;
    clearTimeout(hlaska.t); hlaska.t = setTimeout(() => { h.hidden = true; }, chyba ? 7000 : 3000);
  }

  function hlava(nadpis, zpet) {
    $("#hlava").innerHTML = `<nav>${zpet ? `<a href="${zpet.kam}">← ${esc(zpet.text)}</a>` : ""}<a href="/rozcestnik/">${zpet ? "" : "← "}Rozcestník</a></nav><h1>${esc(nadpis)}</h1>`;
    document.title = nadpis === "Osobní doklady" ? nadpis : nadpis + " · Osobní doklady";
  }
  const PREHLED = { kam: "#prehled", text: "Přehled" };

  // ---------- Přehled ----------
  function vykresliPrehled(osobaId) {
    hlava("Osobní doklady");
    const vse = aktivni();
    if (!vse.length) {
      return `<div class="karta prazdno"><h2>Zatím tu není žádný doklad</h2><p>Přidej první. Stačí osoba, typ a datum konce platnosti.</p><a class="tl hlavni" href="#novy">Přidat doklad</a></div>`;
    }
    const moje = osobaId ? vse.filter((d) => d.osoba_id === osobaId) : vse;
    const s = V.souhrn(moje, typy, dnes());
    const dlazdice = [["prosly", s.prosly === 1 ? "prošlý" : "prošlé"], ["resit", "začít řešit"], ["vyrizuje", "vyřizuje se"], ["chybi", "doplnit"], ["ok", "v pořádku"]]
      .filter(([k]) => s[k] || ["prosly", "resit", "ok"].includes(k))
      .map(([k, t]) => `<button type="button" class="pocet p-${k}${s[k] ? "" : " nula"}" data-akce="filtr" data-stav="${k}" aria-pressed="${filtr.stav === k}"><b>${s[k]}</b>${t}</button>`).join("");
    const cip = (id, text) => {
      const nej = id ? V.serad(vse.filter((d) => d.osoba_id === id), typy, dnes())[0] : null;
      const kod = nej ? stavD(nej).kod : null;
      return `<a class="cip${(osobaId || "") === id ? " on" : ""}" href="${id ? "#osoba/" + esc(id) : "#prehled"}"${(osobaId || "") === id ? ' aria-current="page"' : ""}>${esc(text)}${kod === "prosly" || kod === "resit" ? `<i class="tecka t-${kod}" title="je co řešit"></i>` : ""}</a>`;
    };
    return `<div class="pocty">${dlazdice}</div>
      <div class="cipy" role="navigation" aria-label="Osoby">${cip("", "Všichni")}${data.osoby.map((o) => cip(o.id, o.jmeno)).join("")}</div>
      <input class="hledat" type="search" placeholder="Hledat doklad, zemi, místo uložení" aria-label="Hledat" value="${esc(filtr.text)}" data-vstup="hledat">
      <div id="seznam">${vykresliSeznam(osobaId)}</div>
      <a class="plus" href="#novy${osobaId ? "/" + esc(osobaId) : ""}">+ Přidat doklad</a>`;
  }

  const bezDiakritiky = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

  function vykresliSeznam(osobaId) {
    const slova = bezDiakritiky(filtr.text).split(/\s+/).filter(Boolean);
    const vyhovuje = (d) => (!osobaId || d.osoba_id === osobaId)
      && (!filtr.stav || stavD(d).kod === filtr.stav)
      && slova.every((w) => bezDiakritiky([jmeno(d.osoba_id), nazevTypu(d), d.upresneni, d.zeme ? zeme(d.zeme) : "", d.umisteni, d.poznamka].join(" ")).includes(w));
    const vybrane = V.serad(aktivni().filter(vyhovuje), typy, dnes());
    const filtruje = slova.length || filtr.stav;
    if (!vybrane.length) return `<p class="tise">Nic nenalezeno.</p>${filtruje ? `<button type="button" class="tl" data-akce="zrus-filtr">Zrušit filtr</button>` : ""}`;

    let html = "";
    if (!filtruje) {
      const resit = vybrane.filter((d) => stavD(d).kod !== "ok");
      html += resit.length
        ? `<h2>K vyřízení</h2><div class="seznam">${resit.map((d) => radek(d, !osobaId)).join("")}</div>`
        : `<p class="vse-ok">Všechno v pořádku, nic teď nevyřizuj.</p>`;
      html += vykresliCesty(osobaId);
    }
    const skupiny = data.osoby.filter((o) => vybrane.some((d) => d.osoba_id === o.id));
    if (osobaId || skupiny.length === 1) {
      html += `<h2>${esc(filtruje ? "Nalezeno" : "Všechny doklady")}</h2><div class="seznam">${vybrane.map((d) => radek(d, !osobaId)).join("")}</div>`;
    } else {
      const vseSbaleno = skupiny.every((o) => sbalene.has(o.id));
      html += `<div class="nadskupinami"><h2>Podle osob</h2><button type="button" class="odkaz" data-akce="sbal-vse" data-stav="${vseSbaleno ? "rozbal" : "sbal"}">${vseSbaleno ? "Rozbalit vše" : "Sbalit vše"}</button></div><div class="skupiny">`;
      html += skupiny.map((o) => {
        const jeho = vybrane.filter((d) => d.osoba_id === o.id);
        const zavreno = sbalene.has(o.id);
        return `<section class="seznam"><button type="button" class="skupina" data-akce="sbal" data-id="${esc(o.id)}" aria-expanded="${!zavreno}"><span>${esc(o.jmeno)}</span><small>${jeho.length}</small></button>${zavreno ? "" : jeho.map((d) => radek(d, false)).join("")}</section>`;
      }).join("") + "</div>";
    }
    return html;
  }

  function vykresliCesty(osobaId) {
    if (data.cesty === null) return `<div class="cesta info">Plánované cesty se nepodařilo načíst. Kontrola pasů proti cestám teď neběží.</div>`;
    const nalezy = V.zkontrolujCesty(data.cesty, data.doklady, typy, dnes()).filter((n) => !osobaId || n.osoba_id === osobaId);
    const vazne = nalezy.filter((n) => n.vaha !== "info");
    const bezPasu = [...new Set(nalezy.filter((n) => n.vaha === "info").map((n) => jmeno(n.osoba_id)))];
    if (!vazne.length && !bezPasu.length) return "";
    const jedna = (n) => `<a class="cesta ${n.vaha}" href="#doklad/${esc(n.doklad_id)}"><b>✈️ ${esc(n.cesta.nazev)}, ${V.datum(n.cesta.od)} až ${V.datum(n.cesta.do)}</b>${esc(jmeno(n.osoba_id))}: ${esc(n.text)}.</a>`;
    return `<h2>Plánované cesty</h2>${vazne.slice(0, 4).map(jedna).join("")}
      ${vazne.length > 4 ? `<details><summary>Další (${vazne.length - 4})</summary>${vazne.slice(4).map(jedna).join("")}</details>` : ""}
      ${bezPasu.length ? `<div class="cesta info">Pas nejde ověřit, protože v evidenci chybí nebo nemá platnost: ${esc(bezPasu.join(", "))}.</div>` : ""}`;
  }

  // ---------- Detail ----------
  function vykresliDetail(id) {
    const d = najdi(id);
    if (!d) { hlava("Doklad nenalezen", PREHLED); return `<div class="karta"><p>Tenhle doklad v evidenci není. Možná ho někdo smazal.</p><a class="tl" href="#prehled">Na přehled</a></div>`; }
    const t = typy[d.typ_id], s = stavD(d), sk = skeny(id);
    hlava(plny(d), d.stav === "archiv" ? { kam: "#archiv", text: "Archiv" } : PREHLED);

    let osa = "";
    if (d.vydano && d.platnost_do && d.platnost_do > d.vydano) {
      const cele = V.dnuMezi(d.vydano, d.platnost_do);
      const proc = (iso) => Math.max(0, Math.min(100, V.dnuMezi(d.vydano, iso) / cele * 100)).toFixed(1);
      const z = proc(V.zacitResit(d, t)), ted = proc(dnes());
      osa = `<div class="osa" style="--z:${z}%;--ted:${ted}%" role="img" aria-label="Časová osa platnosti"><i></i><em class="${ted > 85 ? "vlevo" : ted < 15 ? "vpravo" : ""}">dnes</em></div>
        <div class="popisky"><span>vydán<b>${V.datum(d.vydano)}</b></span><span>platí do<b>${V.datum(d.platnost_do)}</b></span></div>`;
    } else if (d.platnost_do) osa = `<p class="velky">platí do <b>${V.datum(d.platnost_do)}</b></p>`;
    else if (d.bez_konce) osa = `<p class="velky">platí bez omezení</p>`;
    else osa = `<p class="velky">Chybí konec platnosti. <a href="#uprav/${esc(id)}">Doplnit</a></p>`;

    const vety = [];
    if (d.stav !== "archiv" && d.platnost_do) {
      if (d.stav !== "vyrizuje_se") {
        const z = V.zacitResit(d, t);
        vety.push(`${z <= dnes() ? "Vyřizovat od" : "Začít vyřizovat"} <b>${V.datum(z)}</b>.`);
      }
      const c = V.pouzitelnyNaCesty(d, t);
      if (c && d.platnost_do >= dnes()) vety.push(`Pro cesty mimo EU počítej jen do <b>${V.datum(c)}</b>.`);
    }

    const zadost = d.stav === "vyrizuje_se" ? `<div class="karta modra"><b>Nový doklad se vyřizuje</b>
        <p>${[d.podano && "Podáno " + V.datum(d.podano), d.vyzvednout && "vyzvednout " + V.datum(d.vyzvednout)].filter(Boolean).join(", ") || "Žádost je podaná"}.</p>
        <div class="dve"><a class="tl hlavni" href="#obnov/${esc(id)}">Mám nový doklad</a><button type="button" class="tl" data-akce="zrus-zadost" data-id="${esc(id)}">Zrušit vyřizování</button></div></div>` : "";

    const kal = d.stav === "platny" && !d.bez_konce && d.platnost_do && t
      ? V.odkazDoKalendare({ osoba: jmeno(d.osoba_id), typ: t, doklad: d, adresa: location.origin + location.pathname + "#doklad/" + id, dnes: dnes() }) : null;
    const akce = `${sk.map((x, i) => `<a class="tl hlavni" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">Otevřít sken${sk.length > 1 ? ": " + esc(x.popis || String(i + 1)) : " v Dropboxu"}</a>`).join("")
        || (d.stav !== "archiv" ? `<a class="tl" href="#uprav/${esc(id)}">Přidat odkaz na sken</a>` : "")}
      ${d.stav === "platny" && !d.bez_konce ? `<div class="dve">${kal ? `<a class="tl" href="${esc(kal.url)}" target="_blank" rel="noopener noreferrer">Přidat do kalendáře</a>` : ""}<button type="button" class="tl" data-akce="ukaz-obnovu">Obnovit doklad</button></div>
      <form class="karta" id="obnova" data-form="zadost" data-id="${esc(id)}" hidden><b>Jak jsi daleko?</b>
        <p>Nový doklad už mám v ruce:</p><a class="tl hlavni" href="#obnov/${esc(id)}">Zapsat nový doklad</a>
        <p>Teprve jsem požádal(a) a čekám:</p>
        <div class="dve"><label>Podáno<input type="date" name="podano" value="${dnes()}" required></label><label>Vyzvednout (nepovinné)<input type="date" name="vyzvednout"></label></div>
        <button class="tl">Uložit, že se vyřizuje</button></form>` : ""}`;

    const pole = [];
    if (d.cislo) pole.push(["Číslo", `<span class="cislo" data-skryte="1">${"•".repeat(Math.min(8, Math.max(4, d.cislo.length - 2)))}${esc(d.cislo.length > 4 ? d.cislo.slice(-2) : "")}</span><button type="button" class="odkaz" data-akce="cislo" data-id="${esc(id)}">Zobrazit</button><button type="button" class="odkaz" data-akce="kopiruj" data-id="${esc(id)}">Kopírovat</button>`]);
    if (d.upresneni) pole.push(["Upřesnění", esc(d.upresneni)]);
    if (d.zeme) pole.push(["Země", esc(zeme(d.zeme))]);
    if (d.umisteni) pole.push(["Kde leží", esc(d.umisteni)]);
    const patriK = d.patri_k_id && najdi(d.patri_k_id);
    if (patriK) pole.push(["Patří k", `<a href="#doklad/${esc(patriK.id)}">${esc(nazevTypu(patriK))}${patriK.stav === "archiv" ? " (v archivu, vozit oba)" : patriK.platnost_do ? " do " + V.datum(patriK.platnost_do) : ""}</a>`]);
    data.doklady.filter((x) => x.patri_k_id === id && x.stav !== "archiv").forEach((x) =>
      pole.push(["Patří k němu", `<a href="#doklad/${esc(x.id)}">${esc(nazevTypu(x))}${x.platnost_do ? " do " + V.datum(x.platnost_do) : ""}</a>`]));
    const stary = d.nahrazuje_id && najdi(d.nahrazuje_id);
    if (stary) pole.push(["Předchozí", `<a href="#doklad/${esc(stary.id)}">v archivu${stary.platnost_do ? ", do " + V.datum(stary.platnost_do) : ""}</a>`]);
    const novejsi = data.doklady.find((x) => x.nahrazuje_id === id);
    if (novejsi) pole.push(["Nahradil ho", `<a href="#doklad/${esc(novejsi.id)}">${esc(nazevTypu(novejsi))}${novejsi.platnost_do ? " do " + V.datum(novejsi.platnost_do) : ""}</a>`]);

    const ukoly = data.ukoly.filter((u) => u.doklad_id === id).sort((a, b) => a.poradi - b.poradi);
    const seznamUkolu = d.stav !== "archiv" && ukoly.length ? `<div class="karta"><b>Kde nahlásit nový doklad</b> <small>${ukoly.filter((u) => u.hotovo).length} z ${ukoly.length}</small>
      ${ukoly.map((u) => `<div class="ukol"><label><input type="checkbox" data-zmena="ukol" data-id="${esc(u.id)}" ${u.hotovo ? "checked" : ""}><span>${esc(u.text)}</span></label><button type="button" class="odkaz" data-akce="smaz-ukol" data-id="${esc(u.id)}" aria-label="Odebrat: ${esc(u.text)}">×</button></div>`).join("")}</div>` : "";

    return `<div class="detail"><div>
        <div class="karta">${stitek(d)}${osa}${vety.length ? `<p>${vety.join(" ")}</p>` : ""}</div>
        ${zadost}${akce}
      </div><div>
        ${pole.length ? `<dl class="karta pole">${pole.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>` : ""}
        ${d.poznamka ? `<div class="karta"><b>Poznámka</b><p class="pozn">${esc(d.poznamka)}</p></div>` : ""}
        ${seznamUkolu}
        ${t && t.postup && d.stav !== "archiv" ? `<div class="karta"><b>Jak vyřídit</b><p class="pozn">${esc(t.postup)}</p></div>` : ""}
        <div class="spodni"><a class="tl" href="#uprav/${esc(id)}">Upravit</a>
          <button type="button" class="tl" data-akce="archiv" data-id="${esc(id)}">${d.stav === "archiv" ? "Vrátit z archivu" : "Do archivu"}</button>
          <button type="button" class="tl nebezpeci" data-akce="smaz" data-id="${esc(id)}">Smazat</button></div>
        ${d.upravil ? `<p class="tise">Naposledy upravil(a) ${esc(d.upravil)}, ${V.datum(V.dnesISO(new Date(d.upraveno)))}.</p>` : ""}
      </div></div>`;
  }

  // ---------- Formulář dokladu (nový, úprava, obnova) ----------
  const PREDSTIHY = [0, 1, 2, 3, 6, 9, 10, 12, 18, 24];
  const predstihText = (m) => (m ? V.mesice(m) + " předem" : "až v den konce");
  let rozepsany = null; // { id, rezim, stary } – id drží i při opakovaném uložení, aby nevznikly dva záznamy

  function vykresliFormular(rezim, puvodni, osobaId) {
    const vzor = puvodni || {};
    const obnova = rezim === "obnov";
    rozepsany = { id: rezim === "uprav" ? vzor.id : crypto.randomUUID(), rezim, stary: puvodni || null };
    hlava(rezim === "uprav" ? "Upravit doklad" : obnova ? "Zapsat nový doklad" : "Nový doklad",
      puvodni ? { kam: "#doklad/" + vzor.id, text: "Zpět na doklad" } : PREHLED);
    const d = obnova
      ? { osoba_id: vzor.osoba_id, typ_id: vzor.typ_id, zeme: vzor.zeme, upresneni: vzor.upresneni, predstih_mesicu: vzor.predstih_mesicu, umisteni: vzor.umisteni, patri_k_id: null }
      : rezim === "uprav" ? vzor : { osoba_id: osobaId, typ_id: "", zeme: "CZ" };
    const sk = rezim === "uprav" ? skeny(vzor.id) : [];
    const t = typy[d.typ_id];
    const zemeVolby = [...new Set([d.zeme, "CZ", ...KODY.slice().sort((a, b) => zeme(a).localeCompare(zeme(b), "cs"))].filter(Boolean))];

    return `<form class="formular" data-form="doklad" novalidate>
      ${obnova ? `<div class="karta modra"><p>Starý doklad (${esc(nazevTypu(vzor).toLowerCase())}${vzor.platnost_do ? ", do " + V.datum(vzor.platnost_do) : ""}) se po uložení přesune do archivu.</p></div>` : ""}
      <fieldset><legend>Kdo</legend><div class="cipy">${data.osoby.map((o) => `<label class="cip"><input type="radio" name="osoba_id" value="${esc(o.id)}" ${d.osoba_id === o.id ? "checked" : ""}>${esc(o.jmeno)}</label>`).join("")}</div></fieldset>
      <label>Typ dokladu<select name="typ_id"><option value="">Vyber typ</option>${data.typy.map((x) => `<option value="${esc(x.id)}" ${d.typ_id === x.id ? "selected" : ""}>${esc(x.ikona)} ${esc(x.nazev)}</option>`).join("")}</select></label>
      <div class="dve"><label>Vydáno<input type="date" name="vydano" value="${esc(d.vydano)}"></label>
        <label>Platí do<input type="date" name="platnost_do" value="${esc(d.platnost_do)}" ${d.bez_konce ? "disabled" : ""}></label></div>
      <div id="navrh">${navrhPlatnosti(t)}</div>
      <label class="zaskrt"><input type="checkbox" name="bez_konce" ${d.bez_konce ? "checked" : ""}>Platí bez omezení</label>
      <div class="dve"><label>Číslo dokladu<input name="cislo" maxlength="40" autocomplete="off" value="${esc(d.cislo)}"></label>
        <label>Země vydání<select name="zeme"><option value="">Neuvedeno</option>${zemeVolby.map((k) => `<option value="${k}" ${d.zeme === k ? "selected" : ""}>${esc(zeme(k))}</option>`).join("")}</select></label></div>
      <fieldset><legend>Skeny v Dropboxu</legend><div id="skeny">${(sk.length ? sk : [{}]).map(radekSkenu).join("")}</div>
        <button type="button" class="odkaz" data-akce="dalsi-sken">+ Další sken</button>
        <p class="napoveda">Otevři soubor v Dropboxu v prohlížeči a zkopíruj adresu. Uvidí ho jen ten, kdo má k souboru v Dropboxu přístup.</p></fieldset>
      <label>Kde doklad leží<input name="umisteni" maxlength="120" list="mista" placeholder="trezor, šuplík, peněženka" value="${esc(d.umisteni)}"></label>
      <datalist id="mista">${[...new Set(data.doklady.map((x) => x.umisteni).filter(Boolean))].map((m) => `<option value="${esc(m)}">`).join("")}</datalist>
      <details ${d.upresneni || d.poznamka || d.patri_k_id || d.predstih_mesicu != null ? "open" : ""}><summary>Další údaje</summary>
        <label>Upřesnění<input name="upresneni" maxlength="80" placeholder="skupina řidičáku, druh víza" value="${esc(d.upresneni)}"></label>
        <label>Upozornit<select name="predstih_mesicu"><option value="" id="predstih-typ">${esc(predstihTypu(t))}</option>${[...new Set([...PREDSTIHY, d.predstih_mesicu].filter((m) => m != null))].sort((a, b) => a - b).map((m) => `<option value="${m}" ${d.predstih_mesicu === m ? "selected" : ""}>${predstihText(m)}</option>`).join("")}</select></label>
        <label>Patří k jinému dokladu<select name="patri_k_id">${volbyPatri(d.osoba_id, d.patri_k_id)}</select></label>
        <label>Poznámka<textarea name="poznamka" rows="3" maxlength="1000">${esc(d.poznamka)}</textarea></label></details>
      ${obnova && t && t.ukoly_po_vymene.length ? `<fieldset><legend>Připomenout, kde nahlásit nový doklad</legend>${t.ukoly_po_vymene.map((u) => `<label class="zaskrt"><input type="checkbox" name="ukol" value="${esc(u)}" checked>${esc(u)}</label>`).join("")}</fieldset>` : ""}
      <p class="chyba" role="alert" hidden></p>
      <div class="dve"><button class="tl hlavni">Uložit doklad</button><a class="tl" href="${puvodni ? "#doklad/" + esc(vzor.id) : "#prehled"}">Zrušit</a></div>
    </form>`;
  }
  const predstihTypu = (t) => (t ? `Podle typu (${predstihText(t.predstih_mesicu)})` : "Podle typu dokladu");
  const navrhPlatnosti = (t) => (t && t.platnosti_let.length
    ? `<div class="navrh"><span>Platnost od vydání:</span>${t.platnosti_let.map((r) => `<button type="button" class="cip" data-akce="platnost" data-let="${r}">${V.roky(r)}</button>`).join("")}</div><p class="napoveda">Navrženo podle typu. Zkontroluj podle dokladu.</p>` : "");
  const volbyPatri = (osobaId, vybrany) => `<option value="">Ne</option>` + data.doklady
    .filter((x) => x.id !== rozepsany.id && (x.id === vybrany || (x.osoba_id === osobaId && x.stav !== "archiv")))
    .map((x) => `<option value="${esc(x.id)}" ${x.id === vybrany ? "selected" : ""}>${esc(nazevTypu(x))}${x.platnost_do ? " do " + V.datum(x.platnost_do) : ""}</option>`).join("");
  const radekSkenu = (s) => `<div class="sken"><input name="sken_url" type="url" inputmode="url" aria-label="Odkaz na sken" placeholder="https://www.dropbox.com/…" maxlength="1000" value="${esc(s.url)}"><input name="sken_popis" aria-label="Popis skenu" maxlength="60" placeholder="přední strana" value="${esc(s.popis)}"><p class="varovani" hidden></p></div>`;

  function zkontrolujSken(radekEl, cislo) {
    const k = V.zkontrolujOdkaz($("[name=sken_url]", radekEl).value, cislo), p = $(".varovani", radekEl);
    p.textContent = k.ok ? k.varovani.join(" ") : k.chyba;
    p.classList.toggle("zle", !k.ok); p.hidden = !p.textContent;
    return k;
  }

  // Doplní konec platnosti, dokud ho uživatel nezadal ručně.
  function doplnPlatnost(f, let_) {
    const t = typy[f.typ_id.value], r = let_ || (t && t.platnosti_let[0]);
    if (!f.vydano.value || !r || f.bez_konce.checked) return;
    if (!let_ && f.platnost_do.value && f.platnost_do.dataset.navrh !== "1") return;
    f.platnost_do.value = V.pridejMesice(f.vydano.value, 12 * r);
    f.platnost_do.dataset.navrh = "1";
  }

  async function ulozFormular(f) {
    const chyba = $(".chyba", f), tl = $("button.hlavni", f);
    const zle = (text, prvek) => { chyba.textContent = text; chyba.hidden = false; chyba.style.visibility = ""; if (prvek) prvek.focus(); chyba.scrollIntoView({ block: "center" }); };
    chyba.hidden = true;
    const osoba = $("[name=osoba_id]:checked", f), h = (n) => f[n].value.trim();
    if (!osoba) return zle("Vyber, komu doklad patří.", $("[name=osoba_id]", f));
    if (!h("typ_id")) return zle("Vyber typ dokladu.", f.typ_id);
    if (f.vydano.validity.badInput || f.platnost_do.validity.badInput) return zle("Datum není celé. Doplň den, měsíc i rok.");
    if (h("vydano") && h("platnost_do") && h("platnost_do") < h("vydano")) return zle("Konec platnosti je dřív než datum vydání.", f.platnost_do);
    if (["cislo", "upresneni", "umisteni", "poznamka"].some((n) => V.jeRodneCislo(h(n)))) return zle("Vypadá to, že je tu rodné číslo. To se do aplikace neukládá, najdeš ho na skenu.");
    const soubory = [];
    for (const r of f.querySelectorAll(".sken")) {
      const url = $("[name=sken_url]", r).value.trim();
      if (!zkontrolujSken(r, h("cislo")).ok) return zle("Zkontroluj odkaz na sken.", $("[name=sken_url]", r));
      if (url) soubory.push({ url, popis: $("[name=sken_popis]", r).value.trim() });
    }
    const { id, rezim, stary } = rozepsany;
    const puvodni = rezim === "uprav" ? stary : {};
    const doklad = {
      id, osoba_id: osoba.value, typ_id: h("typ_id"), upresneni: h("upresneni"), zeme: h("zeme") || null, cislo: h("cislo"),
      vydano: h("vydano") || null, bez_konce: f.bez_konce.checked, platnost_do: f.bez_konce.checked ? null : h("platnost_do") || null,
      predstih_mesicu: h("predstih_mesicu") === "" ? null : Number(h("predstih_mesicu")),
      stav: puvodni.stav || "platny", podano: puvodni.podano || null, vyzvednout: puvodni.vyzvednout || null,
      umisteni: h("umisteni"), poznamka: h("poznamka"), patri_k_id: h("patri_k_id") || null,
      nahrazuje_id: rezim === "obnov" ? stary.id : puvodni.nahrazuje_id || null,
    };
    const ukoly = [...f.querySelectorAll("[name=ukol]:checked")].map((x) => x.value);
    tl.disabled = true; tl.textContent = "Ukládám…";
    try {
      await ulozeni.ulozDoklad(doklad, soubory, ukoly);
      await nactiData();
      rozepsany = null;
      location.replace("#doklad/" + id);
      hlaska(rezim === "obnov" ? "Nový doklad je zapsaný, starý je v archivu." : "Uloženo.");
    } catch (e) { zle(popisChyby(e) + " Vyplněné údaje tu zůstaly."); }
    finally { tl.disabled = false; tl.textContent = "Uložit doklad"; }
  }

  // ---------- Archiv ----------
  function vykresliArchiv() {
    hlava("Archiv", PREHLED);
    const a = data.doklady.filter((d) => d.stav === "archiv").sort((x, y) => ((x.platnost_do || "") < (y.platnost_do || "") ? 1 : -1));
    return a.length ? `<p class="tise">Nahrazené a odložené doklady. Staré číslo pasu se občas hodí do formulářů.</p><div class="seznam">${a.map((d) => radek(d, true)).join("")}</div>`
      : `<p class="tise">Archiv je prázdný. Starý doklad se sem přesune, když ho obnovíš.</p>`;
  }

  // ---------- Typy dokladů ----------
  const IKONY = ["📄", "📘", "🪪", "🚗", "🌍", "🛂", "🏠", "🏥", "📜", "💳", "🎓", "⛵", "🎣", "🏍️", "✈️", "🐕", "🔑"];
  function vykresliTypy() {
    hlava("Typy dokladů", PREHLED);
    return `<p class="tise">Předstih určuje, kdy se doklad v přehledu přepne na „začít řešit“.</p>
      <div class="seznam">${data.typy.map((t) => `<a class="radek" href="#typ/${esc(t.id)}"><span class="ik" aria-hidden="true">${esc(t.ikona)}</span><span class="tx"><b>${esc(t.nazev)}</b><span>${t.bez_konce ? "bez konce platnosti" : predstihText(t.predstih_mesicu)}</span></span><span class="tise">Upravit</span></a>`).join("")}</div>
      <a class="tl hlavni" href="#typ/novy">Přidat typ</a>`;
  }
  function vykresliTyp(id) {
    const t = id === "novy" ? { nazev: "", ikona: "📄", predstih_mesicu: 3, platnosti_let: [], rezerva_cesta_mesicu: null, bez_konce: false, ukoly_po_vymene: [], postup: "", poradi: 85 } : typy[id];
    if (!t) { location.replace("#typy"); return ""; }
    hlava(id === "novy" ? "Nový typ dokladu" : t.nazev, { kam: "#typy", text: "Typy dokladů" });
    const vyber = (hodnoty, ted, popis) => [...new Set([...hodnoty, ted])].sort((a, b) => (a == null ? -1 : b == null ? 1 : a - b)).map((m) => `<option value="${m == null ? "" : m}" ${m === ted ? "selected" : ""}>${popis(m)}</option>`).join("");
    return `<form class="formular" data-form="typ" data-id="${esc(id)}" novalidate>
      <div class="dve ikonka"><label>Ikona<select name="ikona">${[...new Set([t.ikona, ...IKONY])].map((i) => `<option ${i === t.ikona ? "selected" : ""}>${esc(i)}</option>`).join("")}</select></label><label>Název<input name="nazev" maxlength="60" value="${esc(t.nazev)}"></label></div>
      <label>Upozornit<select name="predstih_mesicu">${vyber(PREDSTIHY, t.predstih_mesicu, predstihText)}</select></label>
      <label>Obvyklá platnost v letech<input name="platnosti_let" inputmode="numeric" placeholder="10, 5" value="${esc(t.platnosti_let.join(", "))}"></label><p class="napoveda">Víc možností odděl čárkou, první se nabídne jako výchozí.</p>
      <label>Kontrola proti plánovaným cestám<select name="rezerva_cesta_mesicu">${vyber([null, 0, 3, 6], t.rezerva_cesta_mesicu, (m) => (m == null ? "Nekontrolovat" : m ? `Musí platit ještě ${V.mesice(m)} po návratu` : "Musí platit do návratu"))}</select></label>
      <label class="zaskrt"><input type="checkbox" name="bez_konce" ${t.bez_konce ? "checked" : ""}>Obvykle platí bez omezení</label>
      <label>Kde nahlásit nový doklad<textarea name="ukoly" rows="5" placeholder="každé místo na nový řádek">${esc(t.ukoly_po_vymene.join("\n"))}</textarea></label>
      <label>Jak vyřídit<textarea name="postup" rows="4" maxlength="2000" placeholder="kam jít a co vzít s sebou">${esc(t.postup)}</textarea></label>
      <p class="chyba" role="alert" hidden></p>
      <div class="dve"><button class="tl hlavni">Uložit typ</button><a class="tl" href="#typy">Zrušit</a></div></form>`;
  }
  async function ulozTyp(f) {
    const chyba = $(".chyba", f), zle = (t) => { chyba.textContent = t; chyba.hidden = false; chyba.style.visibility = ""; };
    chyba.hidden = true;
    const nazev = f.nazev.value.trim(), puvodni = typy[f.dataset.id];
    if (!nazev) return zle("Napiš název typu.");
    const roky = f.platnosti_let.value.split(/[,;\s]+/).filter(Boolean).map(Number);
    if (roky.length > 5 || roky.some((r) => !Number.isInteger(r) || r < 1 || r > 99)) return zle("Platnost napiš celými čísly oddělenými čárkou, například 10, 5.");
    const ukoly = f.ukoly.value.split("\n").map((x) => x.trim().slice(0, 120)).filter(Boolean);
    if (ukoly.length > 20) return zle("Míst k nahlášení může být nejvýš 20.");
    let id = puvodni ? puvodni.id : bezDiakritiky(nazev).replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 34) || "typ";
    if (!puvodni) for (let i = 2, zaklad = id; typy[id]; i++) id = zaklad + "_" + i;
    try {
      await ulozeni.ulozTyp({ id, nazev, ikona: f.ikona.value, predstih_mesicu: Number(f.predstih_mesicu.value), platnosti_let: roky,
        rezerva_cesta_mesicu: f.rezerva_cesta_mesicu.value === "" ? null : Number(f.rezerva_cesta_mesicu.value), bez_konce: f.bez_konce.checked,
        ukoly_po_vymene: ukoly, postup: f.postup.value.trim(), poradi: puvodni ? puvodni.poradi : 85 });
      await nactiData(); location.replace("#typy"); hlaska("Typ je uložený.");
    } catch (e) { zle(popisChyby(e)); }
  }

  // ---------- Směrování ----------
  const cast = () => location.hash.replace(/^#/, "").split("/").map((x) => { try { return decodeURIComponent(x); } catch (e) { return x; } });
  const jeFormular = () => ["novy", "uprav", "obnov", "typ"].includes(cast()[0]);
  function vykresli(novaStranka) {
    if (!data) return;
    const [kde, id] = cast(), o = $("#obsah");
    let html;
    if (kde === "doklad") html = vykresliDetail(id);
    else if (kde === "uprav" || kde === "obnov") html = najdi(id) ? vykresliFormular(kde, najdi(id)) : vykresliDetail(id);
    else if (kde === "novy") html = vykresliFormular("novy", null, osoby[id] ? id : undefined);
    else if (kde === "archiv") html = vykresliArchiv();
    else if (kde === "typy") html = vykresliTypy();
    else if (kde === "typ") html = vykresliTyp(id);
    else html = vykresliPrehled(kde === "osoba" && osoby[id] ? id : "");
    o.innerHTML = html;
    if (novaStranka) window.scrollTo(0, 0);
    const vArchivu = data.doklady.filter((d) => d.stav === "archiv").length;
    $("#pata").innerHTML = `<a href="#archiv">Archiv (${vArchivu})</a><a href="#typy">Typy dokladů</a>${jmenoUctu ? `<span>Přihlášen(a): ${esc(jmenoUctu)}</span><button type="button" class="odkaz" data-akce="odhlasit">Odhlásit</button>` : ""}`;
  }

  // ---------- Akce ----------
  const popisChyby = (e) => { if (!e.srozumitelna) console.error(e); return e.srozumitelna ? e.message : "Něco se nepovedlo."; };
  async function nactiData() {
    data = await ulozeni.nacti(dnes());
    typy = Object.fromEntries(data.typy.map((t) => [t.id, t]));
    osoby = Object.fromEntries(data.osoby.map((o) => [o.id, o]));
    nactenoV = Date.now();
  }
  async function proved(akce, zprava) {
    try { await akce(); await nactiData(); vykresli(); if (zprava) hlaska(zprava); }
    catch (e) { hlaska(popisChyby(e), true); vykresli(); }
  }
  const zmen = (id, zmena, zprava) => proved(() => ulozeni.ulozDoklad({ ...najdi(id), ...zmena }, skeny(id).map(({ url, popis }) => ({ url, popis }))), zprava);

  const AKCE = {
    filtr(b) { filtr.stav = filtr.stav === b.dataset.stav ? null : b.dataset.stav; vykresli(); },
    "zrus-filtr"() { filtr.stav = null; filtr.text = ""; vykresli(); },
    sbal(b) { sbalene.has(b.dataset.id) ? sbalene.delete(b.dataset.id) : sbalene.add(b.dataset.id); prekresliSeznam(); },
    "sbal-vse"(b) { sbalene.clear(); if (b.dataset.stav === "sbal") data.osoby.forEach((o) => sbalene.add(o.id)); prekresliSeznam(); },
    cislo(b) {
      const s = $(".cislo", b.parentNode);
      if (s.dataset.skryte) { s.textContent = najdi(b.dataset.id).cislo; delete s.dataset.skryte; b.textContent = "Skrýt"; } else vykresli();
    },
    async kopiruj(b) {
      try { await navigator.clipboard.writeText(najdi(b.dataset.id).cislo); hlaska("Číslo je zkopírované."); }
      catch (e) { hlaska("Kopírování prohlížeč nepovolil. Dej Zobrazit a zkopíruj číslo ručně.", true); }
    },
    "ukaz-obnovu"() { const f = $("#obnova"); f.hidden = !f.hidden; if (!f.hidden) f.scrollIntoView({ block: "nearest" }); },
    "zrus-zadost"(b) { zmen(b.dataset.id, { stav: "platny", podano: null, vyzvednout: null }, "Vyřizování je zrušené."); },
    archiv(b) {
      const d = najdi(b.dataset.id), zpet = d.stav === "archiv";
      zmen(d.id, { stav: zpet ? "platny" : "archiv", podano: null, vyzvednout: null }, zpet ? "Doklad je zpět v přehledu." : "Doklad je v archivu.");
    },
    async smaz(b) {
      const d = najdi(b.dataset.id);
      if (!confirm(`Opravdu smazat: ${plny(d)}?\n\nZáznam zmizí všem a nejde vrátit. Sken v Dropboxu zůstane. Starý doklad je lepší dát do archivu.`)) return;
      try { await ulozeni.smazDoklad(d.id); await nactiData(); location.replace("#prehled"); hlaska("Doklad je smazaný."); }
      catch (e) { hlaska(popisChyby(e), true); }
    },
    "smaz-ukol"(b) { proved(() => ulozeni.smazUkol(b.dataset.id)); },
    platnost(b) {
      const f = b.closest("form");
      if (!f.vydano.value) { hlaska("Nejdřív vyplň datum vydání.", true); f.vydano.focus(); return; }
      f.bez_konce.checked = false; f.platnost_do.disabled = false; doplnPlatnost(f, Number(b.dataset.let));
    },
    "dalsi-sken"() { $("#skeny").insertAdjacentHTML("beforeend", radekSkenu({})); $("#skeny .sken:last-child input").focus(); },
    znovu() { start(); },
    odhlasit() { window.RodinaAuth.odhlasit(); },
  };
  function prekresliSeznam() { const [kde, id] = cast(); $("#seznam").innerHTML = vykresliSeznam(kde === "osoba" && osoby[id] ? id : ""); }

  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-akce]");
    if (b && AKCE[b.dataset.akce]) AKCE[b.dataset.akce](b);
  });
  document.addEventListener("input", (e) => {
    if (e.target.dataset.vstup === "hledat") { filtr.text = e.target.value; prekresliSeznam(); }
    if (e.target.name === "platnost_do") delete e.target.dataset.navrh;
    const stara = e.target.closest("form") && $(".chyba", e.target.closest("form"));
    if (stara) stara.style.visibility = "hidden";           // opravuje se; místo zůstává, aby stránka neuskočila
    // Kontrola hned při psaní: varování až při opuštění pole by posunulo stránku pod prstem a klik na Uložit by se ztratil.
    if (e.target.name === "sken_url" || e.target.name === "cislo") {
      const f = e.target.closest("form");
      f.querySelectorAll(".sken").forEach((r) => zkontrolujSken(r, f.cislo.value));
    }
  });
  document.addEventListener("change", (e) => {
    const el = e.target, f = el.closest("form");
    if (el.dataset.zmena === "ukol") { const u = data.ukoly.find((x) => x.id === el.dataset.id); proved(() => ulozeni.ulozUkol({ ...u, hotovo: el.checked })); return; }
    if (!f || f.dataset.form !== "doklad") return;
    if (el.name === "typ_id") {
      const t = typy[el.value];
      $("#navrh").innerHTML = navrhPlatnosti(t);
      $("#predstih-typ").textContent = predstihTypu(t);
      if (rozepsany.rezim === "novy" && t) { f.bez_konce.checked = t.bez_konce; f.platnost_do.disabled = t.bez_konce; if (t.bez_konce) f.platnost_do.value = ""; }
    }
    if (el.name === "osoba_id") f.patri_k_id.innerHTML = volbyPatri(el.value, null);
    if (el.name === "bez_konce") { f.platnost_do.disabled = el.checked; if (el.checked) f.platnost_do.value = ""; }
    if (["typ_id", "vydano", "bez_konce"].includes(el.name)) doplnPlatnost(f);
  });
  document.addEventListener("submit", (e) => {
    const f = e.target; e.preventDefault();
    if (f.dataset.form === "doklad") ulozFormular(f);
    if (f.dataset.form === "typ") ulozTyp(f);
    if (f.dataset.form === "zadost") {
      if (f.vyzvednout.value && f.vyzvednout.value < f.podano.value) return hlaska("Vyzvednutí je dřív než podání žádosti.", true);
      zmen(f.dataset.id, { stav: "vyrizuje_se", podano: f.podano.value || null, vyzvednout: f.vyzvednout.value || null }, "Uloženo, doklad se vyřizuje.");
    }
  });
  window.addEventListener("hashchange", () => vykresli(true));
  // Návrat do aplikace z pozadí: po delší době načíst čerstvá data (mohl je změnit někdo z rodiny).
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && data && !jeFormular() && Date.now() - nactenoV > 600000) proved(async () => {});
  });

  // ---------- Start ----------
  async function start() {
    const o = $("#obsah");
    o.innerHTML = `<p class="tise">Načítám doklady…</p>`;
    try {
      if (DEMO) {
        $("#ukazka").hidden = false;
        if (!ulozeni) ulozeni = window.Uloziste.pamet(window.demoData(dnes()));
      } else {
        if (!window.RodinaAuth || !window.RodinaAuth.nastaveno) throw Object.assign(new Error("Nepodařilo se načíst společné přihlášení z Rozcestníku."), { srozumitelna: true });
        const s = await window.RodinaAuth.vyzadujPrihlaseni();
        if (!s) return;                                   // přesměrování na přihlášení, nebo „Nemáte přístup“
        jmenoUctu = s.jmeno || "";
        ulozeni = window.Uloziste.supabase(window.RodinaAuth.client);
      }
      await nactiData();
      vykresli(true);
    } catch (e) {
      o.innerHTML = `<div class="karta"><b>Doklady se nepodařilo načíst</b><p>${esc(popisChyby(e))}</p><div class="dve"><button type="button" class="tl hlavni" data-akce="znovu">Zkusit znovu</button><a class="tl" href="/rozcestnik/">Na Rozcestník</a></div></div>`;
    }
  }
  start();
})();
