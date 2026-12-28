-- Osobní doklady: tabulky v rodinném Supabase projektu.
-- Přístup mají jen členové rodiny (je_clen()), hlídá to databáze, ne stránka.
-- Osoby se berou z existující tabulky travel_people (Rodinné cesty).

-- ---------- Typy dokladů ----------
create table public.dok_typy (
  id text primary key check (id ~ '^[a-z0-9_]{1,40}$'),
  nazev text not null check (length(btrim(nazev)) between 1 and 60),
  ikona text not null default '📄' check (length(ikona) between 1 and 8),
  predstih_mesicu integer not null default 3 check (predstih_mesicu between 0 and 36),
  platnosti_let integer[] not null default '{}' check (cardinality(platnosti_let) <= 5),
  rezerva_cesta_mesicu integer check (rezerva_cesta_mesicu between 0 and 12),
  bez_konce boolean not null default false,
  ukoly_po_vymene text[] not null default '{}' check (cardinality(ukoly_po_vymene) <= 20),
  postup text not null default '' check (length(postup) <= 2000),
  poradi integer not null default 100
);
comment on column public.dok_typy.platnosti_let is 'Nabízené délky platnosti, první je výchozí.';
comment on column public.dok_typy.rezerva_cesta_mesicu is 'Vyplněno = doklad se kontroluje proti plánovaným cestám.';

-- ---------- Doklady ----------
create table public.dok_doklady (
  id uuid primary key default gen_random_uuid(),
  osoba_id text not null references public.travel_people(id),
  typ_id text not null references public.dok_typy(id),
  upresneni text not null default '' check (length(upresneni) <= 80),
  zeme text check (zeme ~ '^[A-Z]{2}$'),
  cislo text not null default '' check (length(cislo) <= 40),
  vydano date,
  platnost_do date,
  bez_konce boolean not null default false,
  predstih_mesicu integer check (predstih_mesicu between 0 and 36),
  stav text not null default 'platny' check (stav in ('platny', 'vyrizuje_se', 'archiv')),
  podano date,
  vyzvednout date,
  umisteni text not null default '' check (length(umisteni) <= 120),
  poznamka text not null default '' check (length(poznamka) <= 1000),
  nahrazuje_id uuid references public.dok_doklady(id) on delete set null,
  patri_k_id uuid references public.dok_doklady(id) on delete set null,
  upravil text,
  vytvoreno timestamptz not null default now(),
  upraveno timestamptz not null default now(),
  check (platnost_do is null or vydano is null or platnost_do >= vydano),
  check (not (bez_konce and platnost_do is not null)),
  check (nahrazuje_id is distinct from id and patri_k_id is distinct from id),
  -- rodné číslo do aplikace nepatří
  check ((cislo || ' ' || upresneni || ' ' || umisteni || ' ' || poznamka) !~ '\d{6}\s*/\s*\d{3,4}')
);
create index dok_doklady_osoba_idx on public.dok_doklady (osoba_id);
create index dok_doklady_typ_idx on public.dok_doklady (typ_id);
create index dok_doklady_nahrazuje_idx on public.dok_doklady (nahrazuje_id);
create index dok_doklady_patri_k_idx on public.dok_doklady (patri_k_id);

-- ---------- Skeny (jen odkazy do Dropboxu) ----------
create table public.dok_soubory (
  id uuid primary key default gen_random_uuid(),
  doklad_id uuid not null references public.dok_doklady(id) on delete cascade,
  popis text not null default '' check (length(popis) <= 60),
  url text not null check (url ~ '^https://(www\.)?dropbox\.com/' and length(url) <= 1000),
  poradi integer not null default 1
);
create index dok_soubory_doklad_idx on public.dok_soubory (doklad_id);

-- ---------- Úkoly po výměně dokladu ----------
create table public.dok_ukoly (
  id uuid primary key default gen_random_uuid(),
  doklad_id uuid not null references public.dok_doklady(id) on delete cascade,
  text text not null check (length(btrim(text)) between 1 and 120),
  hotovo boolean not null default false,
  poradi integer not null default 1
);
create index dok_ukoly_doklad_idx on public.dok_ukoly (doklad_id);

-- ---------- Kdo naposledy upravil (z prohlížeče nejde podvrhnout) ----------
create function public.dok_upravil() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then new.vytvoreno := old.vytvoreno; else new.vytvoreno := now(); end if;
  new.upraveno := now();
  new.upravil := case when auth.jwt() ->> 'email' is null then null else public.moje_jmeno() end;
  return new;
end $$;
create trigger dok_doklady_upravil before insert or update on public.dok_doklady
  for each row execute function public.dok_upravil();

-- ---------- Uložení najednou: doklad + skeny, u obnovy i archivace starého a úkoly ----------
-- Běží s právy přihlášeného (security invoker), takže platí stejná pravidla jako u tabulek.
-- Opakované uložení téhož dokladu (stejné id) nic nezdvojí.
create function public.dok_uloz(p_doklad jsonb, p_soubory jsonb default '[]', p_ukoly jsonb default '[]')
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  v_id uuid := (p_doklad ->> 'id')::uuid;
  v_stary uuid := nullif(p_doklad ->> 'nahrazuje_id', '')::uuid;
  v_novy boolean;
  r public.dok_doklady;
begin
  if v_id is null then raise exception 'Chybí id dokladu.'; end if;
  r := jsonb_populate_record(null::public.dok_doklady, p_doklad);
  v_novy := not exists (select 1 from public.dok_doklady where id = v_id);

  insert into public.dok_doklady as d
    (id, osoba_id, typ_id, upresneni, zeme, cislo, vydano, platnost_do, bez_konce, predstih_mesicu,
     stav, podano, vyzvednout, umisteni, poznamka, nahrazuje_id, patri_k_id)
  values
    (v_id, r.osoba_id, r.typ_id, coalesce(r.upresneni, ''), r.zeme, coalesce(r.cislo, ''), r.vydano, r.platnost_do,
     coalesce(r.bez_konce, false), r.predstih_mesicu, coalesce(r.stav, 'platny'), r.podano, r.vyzvednout,
     coalesce(r.umisteni, ''), coalesce(r.poznamka, ''), v_stary, r.patri_k_id)
  on conflict (id) do update set
    osoba_id = excluded.osoba_id, typ_id = excluded.typ_id, upresneni = excluded.upresneni, zeme = excluded.zeme,
    cislo = excluded.cislo, vydano = excluded.vydano, platnost_do = excluded.platnost_do, bez_konce = excluded.bez_konce,
    predstih_mesicu = excluded.predstih_mesicu, stav = excluded.stav, podano = excluded.podano,
    vyzvednout = excluded.vyzvednout, umisteni = excluded.umisteni, poznamka = excluded.poznamka,
    patri_k_id = excluded.patri_k_id;

  delete from public.dok_soubory where doklad_id = v_id;
  insert into public.dok_soubory (doklad_id, popis, url, poradi)
  select v_id, coalesce(s.o ->> 'popis', ''), s.o ->> 'url', s.n
  from jsonb_array_elements(p_soubory) with ordinality as s(o, n);

  if v_novy then
    insert into public.dok_ukoly (doklad_id, text, poradi)
    select v_id, u.t, u.n from jsonb_array_elements_text(p_ukoly) with ordinality as u(t, n);
    if v_stary is not null then
      update public.dok_doklady set stav = 'archiv', podano = null, vyzvednout = null where id = v_stary;
    end if;
  end if;
  return v_id;
end $$;

-- ---------- Oprávnění ----------
alter table public.dok_typy enable row level security;
alter table public.dok_doklady enable row level security;
alter table public.dok_soubory enable row level security;
alter table public.dok_ukoly enable row level security;

create policy "jen rodina" on public.dok_typy for all to authenticated
  using ((select public.je_clen())) with check ((select public.je_clen()));
create policy "jen rodina" on public.dok_doklady for all to authenticated
  using ((select public.je_clen())) with check ((select public.je_clen()));
create policy "jen rodina" on public.dok_soubory for all to authenticated
  using ((select public.je_clen())) with check ((select public.je_clen()));
create policy "jen rodina" on public.dok_ukoly for all to authenticated
  using ((select public.je_clen())) with check ((select public.je_clen()));

revoke all on public.dok_typy, public.dok_doklady, public.dok_soubory, public.dok_ukoly from anon, authenticated;
grant select, insert, update, delete on public.dok_typy, public.dok_doklady, public.dok_soubory, public.dok_ukoly to authenticated;
revoke execute on function public.dok_uloz(jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.dok_uloz(jsonb, jsonb, jsonb) to authenticated;
revoke execute on function public.dok_upravil() from public, anon, authenticated;

-- ---------- Výchozí typy (dají se upravit v aplikaci) ----------
insert into public.dok_typy (id, nazev, ikona, predstih_mesicu, platnosti_let, rezerva_cesta_mesicu, bez_konce, ukoly_po_vymene, postup, poradi) values
  ('pas', 'Cestovní pas', '📘', 10, '{10,5}', 6, false,
   '{"Víza a povolení k pobytu","Banka","Profily u aerolinek","Zaměstnavatel","Škola"}',
   'Vyřizuje se osobně, v ČR na úřadě, v zahraničí na zastupitelském úřadě. V zahraničí počítej až se 120 dny.', 10),
  ('op', 'Občanský průkaz', '🪪', 3, '{10,5,35}', null, false, '{"Banka","Zaměstnavatel"}',
   'Platí 10 let, u dětí do 15 let 5 let, nad 70 let 35 let.', 20),
  ('ridicak', 'Řidičský průkaz', '🚗', 3, '{10}', null, false, '{"Mezinárodní řidičský průkaz"}',
   'Výměna je zdarma nejdřív 90 dnů před koncem platnosti, dřív se za ni platí.', 30),
  ('mrp', 'Mezinárodní řidičský průkaz', '🌍', 1, '{1,3}', null, false, '{}',
   'Podle Ženevské úmluvy platí 1 rok, podle Vídeňské 3 roky. Nikdy déle než český řidičák.', 40),
  ('vizum', 'Vízum', '🛂', 3, '{}', 0, false, '{}', '', 50),
  ('pobyt', 'Povolení k pobytu', '🏠', 3, '{}', 0, false, '{}', '', 60),
  ('pojistovna', 'Průkaz pojišťovny', '🏥', 1, '{}', null, false, '{}', '', 70),
  ('matrika', 'Rodný nebo oddací list', '📜', 0, '{}', null, true, '{}', '', 80),
  ('jine', 'Jiný doklad', '📄', 3, '{}', null, false, '{}', '', 90);
