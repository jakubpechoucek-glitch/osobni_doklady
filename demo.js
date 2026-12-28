// Smyšlená rodina pro ukázku ?demo. Data jsou relativní ke dnešku, aby ukázka nezestárla.
// Žádné číslo, jméno ani odkaz není skutečné.
(function () {
  "use strict";
  window.demoData = function (dnes) {
    const V = window.Vypocty;
    const za = (mesicu, dnu) => V.pridejDny(V.pridejMesice(dnes, mesicu), dnu || 0);
    const typ = (id, nazev, ikona, predstih_mesicu, platnosti_let, rezerva_cesta_mesicu, bez_konce, ukoly_po_vymene, postup, poradi) =>
      ({ id, nazev, ikona, predstih_mesicu, platnosti_let, rezerva_cesta_mesicu, bez_konce, ukoly_po_vymene, postup, poradi });
    const typy = [
      typ("pas", "Cestovní pas", "📘", 10, [10, 5], 6, false, ["Víza a povolení k pobytu", "Banka", "Profily u aerolinek", "Zaměstnavatel", "Škola"], "Vyřizuje se osobně, v ČR na úřadě, v zahraničí na zastupitelském úřadě. V zahraničí počítej až se 120 dny.", 10),
      typ("op", "Občanský průkaz", "🪪", 3, [10, 5, 35], null, false, ["Banka", "Zaměstnavatel"], "Platí 10 let, u dětí do 15 let 5 let, nad 70 let 35 let.", 20),
      typ("ridicak", "Řidičský průkaz", "🚗", 3, [10], null, false, ["Mezinárodní řidičský průkaz"], "Výměna je zdarma nejdřív 90 dnů před koncem platnosti, dřív se za ni platí.", 30),
      typ("mrp", "Mezinárodní řidičský průkaz", "🌍", 1, [1, 3], null, false, [], "Podle Ženevské úmluvy platí 1 rok, podle Vídeňské 3 roky. Nikdy déle než český řidičák.", 40),
      typ("vizum", "Vízum", "🛂", 3, [], 0, false, [], "", 50),
      typ("pobyt", "Povolení k pobytu", "🏠", 3, [], 0, false, [], "", 60),
      typ("pojistovna", "Průkaz pojišťovny", "🏥", 1, [], null, false, [], "", 70),
      typ("matrika", "Rodný nebo oddací list", "📜", 0, [], null, true, [], "", 80),
      typ("jine", "Jiný doklad", "📄", 3, [], null, false, [], "", 90),
    ];
    const osoby = [
      { id: "petr", jmeno: "Petr", barva: "#4ac6dd" }, { id: "eva", jmeno: "Eva", barva: "#f29cbc" },
      { id: "tom", jmeno: "Tom", barva: "#ffc56b" }, { id: "ela", jmeno: "Ela", barva: "#8fd694" },
    ];
    const doklady = [], soubory = [];
    let n = 0;
    const id = () => "00000000-0000-4000-8000-" + String(++n).padStart(12, "0");
    const pridej = (osoba_id, typ_id, platnost_do, let_, dalsi, sken) => {
      const d = {
        id: id(), osoba_id, typ_id, upresneni: "", zeme: "CZ", cislo: "DEMO" + String(1000 + n * 37), vydano: platnost_do && let_ ? V.pridejMesice(platnost_do, -12 * let_) : null,
        platnost_do, bez_konce: false, predstih_mesicu: null, stav: "platny", podano: null, vyzvednout: null, umisteni: "trezor, modré desky", poznamka: "",
        nahrazuje_id: null, patri_k_id: null, upravil: "Ukázka", upraveno: dnes + "T08:00:00Z", ...dalsi,
      };
      doklady.push(d);
      if (sken !== false) soubory.push({ id: id(), doklad_id: d.id, popis: "Sken", url: `https://www.dropbox.com/home/Ukazka/${osoba_id}/${typ_id}.pdf`, poradi: 1 });
      return d;
    };
    const stary = pridej("eva", "pas", za(-112, 6), 10, { stav: "archiv" }, false);
    const pasEvy = pridej("eva", "pas", za(7, 17), 10, { nahrazuje_id: stary.id });
    pridej("eva", "vizum", za(8, 4), 2, { zeme: "TH", upresneni: "turistické", patri_k_id: pasEvy.id });
    pridej("eva", "op", za(52, 21), 10, { umisteni: "peněženka" });
    pridej("eva", "ridicak", za(82, 11), 10, { upresneni: "skupina B", umisteni: "peněženka" });
    pridej("petr", "ridicak", za(0, -16), 10, { upresneni: "skupiny B, A2", umisteni: "peněženka" });
    pridej("petr", "pas", za(90, 2), 10);
    pridej("petr", "op", za(61, 5), 10, { stav: "platny", umisteni: "peněženka" });
    pridej("petr", "matrika", null, 0, { bez_konce: true, cislo: "" });
    pridej("tom", "pas", za(38, 9), 10);
    pridej("tom", "op", za(1, 3), 5, { stav: "vyrizuje_se", podano: za(0, -9), vyzvednout: za(0, 12), umisteni: "peněženka" });
    pridej("tom", "pojistovna", null, 0, { cislo: "", umisteni: "" }, false);
    pridej("ela", "pas", za(31, 0), 5);
    pridej("ela", "op", za(2, 3), 5);
    pridej("ela", "matrika", null, 0, { bez_konce: true, cislo: "" });
    const ukoly = [
      { id: id(), doklad_id: pasEvy.id, text: "Banka", hotovo: true, poradi: 1 },
      { id: id(), doklad_id: pasEvy.id, text: "Profily u aerolinek", hotovo: false, poradi: 2 },
    ];
    const cesty = [
      { id: "c1", nazev: "Thajsko", od: za(3, 5), do: za(3, 19), osoby: ["petr", "eva", "tom", "ela"] },
      { id: "c2", nazev: "Lyže v Alpách", od: za(1, 10), do: za(1, 17), osoby: ["petr", "ela"] },
    ];
    return { osoby, typy, doklady, soubory, ukoly, cesty };
  };
})();
