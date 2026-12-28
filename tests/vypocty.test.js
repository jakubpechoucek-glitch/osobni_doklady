const test = require("node:test");
const assert = require("node:assert/strict");
const V = require("../vypocty.js");

const typy = {
  pas: { id: "pas", nazev: "Cestovní pas", predstih_mesicu: 10, rezerva_cesta_mesicu: 6 },
  op: { id: "op", nazev: "Občanský průkaz", predstih_mesicu: 3, rezerva_cesta_mesicu: null },
  vizum: { id: "vizum", nazev: "Vízum", predstih_mesicu: 3, rezerva_cesta_mesicu: 0 },
};
const dnes = "2026-12-28";
const d = (o) => ({ id: "x", osoba_id: "eva", typ_id: "op", stav: "platny", bez_konce: false, predstih_mesicu: null, platnost_do: null, ...o });

test("posun o měsíce drží konec měsíce", () => {
  assert.equal(V.pridejMesice("2027-03-31", -1), "2027-02-28");
  assert.equal(V.pridejMesice("2028-03-31", -1), "2028-02-29");
  assert.equal(V.pridejMesice("2027-01-15", -10), "2026-03-15");
  assert.equal(V.pridejMesice("2024-02-29", 120), "2034-02-28");
  assert.equal(V.pridejMesice("2026-12-10", 1), "2027-01-10");
});

test("celé měsíce mezi dny", () => {
  assert.equal(V.mesicuMezi("2026-12-28", "2027-08-14"), 7);
  assert.equal(V.mesicuMezi("2027-04-16", "2027-08-14"), 3);
  assert.equal(V.mesicuMezi("2027-04-16", "2027-08-16"), 4);
  assert.equal(V.mesicuMezi("2027-01-31", "2027-02-28"), 1);
});

test("doba slovy se správným skloňováním", () => {
  assert.equal(V.dobaSlovy(dnes, "2026-12-29"), "1 den");
  assert.equal(V.dobaSlovy(dnes, "2026-12-31"), "3 dny");
  assert.equal(V.dobaSlovy(dnes, "2027-03-03"), "65 dní");
  assert.equal(V.dobaSlovy(dnes, "2027-08-14"), "7 měsíců");
  assert.equal(V.dobaSlovy(dnes, "2031-05-21"), "4 roky");
  assert.equal(V.dobaSlovy(dnes, "2033-11-09"), "6 let");
});

test("stav: v poslední den ještě platí, druhý den je prošlý", () => {
  assert.equal(V.stav(d({ platnost_do: dnes }), typy.op, dnes).kod, "resit");
  assert.equal(V.stav(d({ platnost_do: dnes }), typy.op, dnes).text, "končí dnes");
  const p = V.stav(d({ platnost_do: "2026-12-27" }), typy.op, dnes);
  assert.equal(p.kod, "prosly");
  assert.equal(p.text, "prošlý 1 den");
});

test("stav: začít řešit přesně v den předstihu", () => {
  assert.equal(V.stav(d({ platnost_do: "2027-03-28" }), typy.op, dnes).kod, "resit");
  assert.equal(V.stav(d({ platnost_do: "2027-03-29" }), typy.op, dnes).kod, "ok");
});

test("vlastní předstih přebije typ, i když je nula", () => {
  assert.equal(V.stav(d({ platnost_do: "2027-01-10", predstih_mesicu: 0 }), typy.op, dnes).kod, "ok");
  assert.equal(V.stav(d({ platnost_do: "2027-12-01", predstih_mesicu: 12 }), typy.op, dnes).kod, "resit");
});

test("stav: archiv, vyřizuje se, bez konce, chybí", () => {
  assert.equal(V.stav(d({ stav: "archiv", platnost_do: "2020-01-01" }), typy.op, dnes).kod, "archiv");
  assert.equal(V.stav(d({ stav: "vyrizuje_se", platnost_do: "2020-01-01" }), typy.op, dnes).kod, "vyrizuje");
  assert.equal(V.stav(d({ bez_konce: true }), typy.op, dnes).kod, "ok");
  assert.equal(V.stav(d({}), typy.op, dnes).kod, "chybi");
});

test("řazení a souhrn", () => {
  const seznam = [
    d({ id: "ok", platnost_do: "2030-01-01" }), d({ id: "resit2", platnost_do: "2027-02-01" }),
    d({ id: "prosly", platnost_do: "2026-01-01" }), d({ id: "resit1", platnost_do: "2027-01-15" }), d({ id: "bez", bez_konce: true }),
  ];
  assert.deepEqual(V.serad(seznam, typy, dnes).map((x) => x.id), ["prosly", "resit1", "resit2", "ok", "bez"]);
  assert.deepEqual(V.souhrn(seznam, typy, dnes), { prosly: 1, resit: 2, vyrizuje: 0, chybi: 0, ok: 2, archiv: 0 });
});

const cesta = { id: "c", nazev: "Thajsko", od: "2027-04-02", do: "2027-04-16", osoby: ["eva"] };
const kontrola = (doklady, c = cesta) => V.zkontrolujCesty([c], doklady, typy, dnes);

test("cesty: pas s malou rezervou po návratu", () => {
  const n = kontrola([d({ typ_id: "pas", platnost_do: "2027-08-14" })]);
  assert.equal(n.length, 1);
  assert.equal(n[0].vaha, "pozor");
  assert.match(n[0].text, /3 měsíce/);
});

test("cesty: hranice 6 měsíců, konec během cesty, chybějící pas", () => {
  assert.equal(kontrola([d({ typ_id: "pas", platnost_do: "2027-10-16" })]).length, 0);
  assert.equal(kontrola([d({ typ_id: "pas", platnost_do: "2027-10-15" })]).length, 1);
  assert.equal(kontrola([d({ typ_id: "pas", platnost_do: "2027-04-10" })])[0].vaha, "vazne");
  assert.equal(kontrola([])[0].vaha, "info");
});

test("cesty: starý pas v archivu se nepočítá, nový ano", () => {
  const n = kontrola([d({ typ_id: "pas", stav: "archiv", platnost_do: "2035-01-01" }), d({ typ_id: "pas", platnost_do: "2036-01-01" })]);
  assert.equal(n.length, 0);
});

test("cesty: vízum končící před návratem a už skončená cesta", () => {
  const pas = d({ typ_id: "pas", platnost_do: "2036-01-01" });
  assert.match(kontrola([pas, d({ typ_id: "vizum", platnost_do: "2027-04-05" })])[0].text, /vízum skončí/);
  assert.equal(kontrola([], { ...cesta, od: "2026-01-01", do: "2026-01-05" }).length, 0);
});

test("odkaz na sken", () => {
  assert.equal(V.zkontrolujOdkaz("").ok, true);
  assert.equal(V.zkontrolujOdkaz("https://www.dropbox.com/home/Doklady/pas.pdf").varovani.length, 0);
  assert.equal(V.zkontrolujOdkaz("https://dropbox.com.podvod.cz/x").ok, false);
  assert.equal(V.zkontrolujOdkaz("javascript:alert(1)").ok, false);
  assert.equal(V.zkontrolujOdkaz("http://www.dropbox.com/home/x").ok, false);
  assert.equal(V.zkontrolujOdkaz("https://www.dropbox.com/scl/fi/abc/pas.pdf?rlkey=1").varovani.length, 1);
  assert.equal(V.zkontrolujOdkaz("https://www.dropbox.com/home/D/pas%2012345678.pdf", "1234 5678").varovani.length, 1);
});

test("rodné číslo poznáme jen s lomítkem, číslo dokladu projde", () => {
  assert.equal(V.jeRodneCislo("rč 000101/0009"), true);
  assert.equal(V.jeRodneCislo("123456789"), false);
});

test("kalendář: den začít vyřizovat, bez čísla dokladu; když už nastal, tak zítra", () => {
  const spolecne = { osoba: "Eva", typ: typy.op, adresa: "https://x/#doklad/1", dnes };
  const k = V.odkazDoKalendare({ ...spolecne, doklad: d({ cislo: "TAJNE123", platnost_do: "2027-06-30" }) });
  assert.equal(k.den, "2027-03-30");
  assert.match(k.url, /dates=20270330%2F20270331/);
  assert.doesNotMatch(k.url, /TAJNE123/);
  assert.equal(V.odkazDoKalendare({ ...spolecne, doklad: d({ platnost_do: "2027-01-05" }) }).den, "2026-12-29");
  assert.equal(V.odkazDoKalendare({ ...spolecne, doklad: d({ bez_konce: true }) }), null);
});
