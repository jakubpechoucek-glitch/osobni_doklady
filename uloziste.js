// Ukládání dat: Supabase (ostrý provoz), nebo paměť (?demo). Obě varianty mají stejné funkce:
//   nacti()  ulozDoklad(doklad, soubory, ukoly)  smazDoklad(id)  ulozUkol(ukol)  smazUkol(id)  ulozTyp(typ)
(function () {
  "use strict";

  // Chyba služby převedená na větu, které rozumí každý.
  function srozumitelne(error) {
    const kod = String((error && (error.code || error.status)) || "");
    const zprava = (error && error.message) || "";
    console.error("Chyba databáze:", kod, zprava);
    let text;
    if (/JWT|PGRST30/.test(kod + zprava) || kod === "401") text = "Přihlášení vypršelo. Otevři Rozcestník a přihlas se znovu.";
    else if (kod === "42501" || kod === "403") text = "K tomuhle nemáš oprávnění.";
    else if (/fetch|network|load failed/i.test(zprava)) text = "Není spojení s databází. Zkontroluj internet a zkus to znovu.";
    else if (kod === "23514") text = "Některý údaj databáze odmítla. Zkontroluj data, délku textů a odkaz na sken.";
    else if (kod === "23503") text = "Tenhle záznam ještě používá něco jiného.";
    else text = "Databáze vrátila chybu" + (kod ? " " + kod : "") + ". Zkus to za chvíli znovu.";
    const e = new Error(text);
    e.srozumitelna = true;
    return e;
  }

  function supabaseUloziste(client) {
    const cekej = async (dotaz) => {
      let v;
      try { v = await dotaz; } catch (e) { throw srozumitelne(e); }
      if (v.error) throw srozumitelne(v.error);
      return v.data;
    };
    return {
      async nacti(dnes) {
        const [osoby, typy, doklady, soubory, ukoly] = await Promise.all([
          cekej(client.from("travel_people").select("id,display_name,color").eq("active", true).order("display_name")),
          cekej(client.from("dok_typy").select("*").order("poradi").order("nazev")),
          cekej(client.from("dok_doklady").select("*")),
          cekej(client.from("dok_soubory").select("*").order("poradi")),
          cekej(client.from("dok_ukoly").select("*").order("poradi")),
        ]);
        // Cesty patří jiné aplikaci. Když nejdou načíst, doklady fungují dál a jen se to oznámí.
        let cesty = null;
        try {
          const c = await cekej(client.from("travel_trips")
            .select("id,title,planned_start,planned_end,travel_trip_people(person_id)")
            .eq("status", "planned").gte("planned_end", dnes).order("planned_start"));
          cesty = c.map((t) => ({ id: t.id, nazev: t.title, od: t.planned_start, do: t.planned_end, osoby: t.travel_trip_people.map((p) => p.person_id) }));
        } catch (e) { /* zapsáno do konzole ve srozumitelne() */ }
        return { osoby: osoby.map((o) => ({ id: o.id, jmeno: o.display_name, barva: o.color })), typy, doklady, soubory, ukoly, cesty };
      },
      ulozDoklad: (doklad, soubory, ukoly) => cekej(client.rpc("dok_uloz", { p_doklad: doklad, p_soubory: soubory, p_ukoly: ukoly || [] })),
      smazDoklad: (id) => cekej(client.from("dok_doklady").delete().eq("id", id)),
      ulozUkol: (u) => cekej(client.from("dok_ukoly").upsert(u)),
      smazUkol: (id) => cekej(client.from("dok_ukoly").delete().eq("id", id)),
      ulozTyp: (t) => cekej(client.from("dok_typy").upsert(t)),
    };
  }

  // Paměťová varianta pro ukázku. Chová se jako databáze, po obnovení stránky je vše zpět.
  function pametoveUloziste(data) {
    const kopie = (x) => JSON.parse(JSON.stringify(x));
    const db = kopie(data);
    const zapis = (tabulka, radek) => {
      const i = tabulka.findIndex((r) => r.id === radek.id);
      if (i < 0) tabulka.push(kopie(radek)); else tabulka[i] = { ...tabulka[i], ...kopie(radek) };
    };
    return {
      nacti: async () => kopie(db),
      async ulozDoklad(doklad, soubory, ukoly) {
        const novy = !db.doklady.some((d) => d.id === doklad.id);
        zapis(db.doklady, { ...doklad, upravil: "Ukázka", upraveno: new Date().toISOString() });
        db.soubory = db.soubory.filter((s) => s.doklad_id !== doklad.id)
          .concat(soubory.map((s, i) => ({ ...kopie(s), id: crypto.randomUUID(), doklad_id: doklad.id, poradi: i + 1 })));
        if (novy) {
          (ukoly || []).forEach((text, i) => db.ukoly.push({ id: crypto.randomUUID(), doklad_id: doklad.id, text, hotovo: false, poradi: i + 1 }));
          const stary = db.doklady.find((d) => d.id === doklad.nahrazuje_id);
          if (stary) Object.assign(stary, { stav: "archiv", podano: null, vyzvednout: null });
        }
        return doklad.id;
      },
      async smazDoklad(id) {
        db.doklady = db.doklady.filter((d) => d.id !== id);
        db.soubory = db.soubory.filter((s) => s.doklad_id !== id);
        db.ukoly = db.ukoly.filter((u) => u.doklad_id !== id);
        db.doklady.forEach((d) => { if (d.nahrazuje_id === id) d.nahrazuje_id = null; if (d.patri_k_id === id) d.patri_k_id = null; });
      },
      ulozUkol: async (u) => zapis(db.ukoly, u),
      smazUkol: async (id) => { db.ukoly = db.ukoly.filter((u) => u.id !== id); },
      ulozTyp: async (t) => { zapis(db.typy, t); db.typy.sort((a, b) => a.poradi - b.poradi); },
    };
  }

  window.Uloziste = { supabase: supabaseUloziste, pamet: pametoveUloziste };
})();
