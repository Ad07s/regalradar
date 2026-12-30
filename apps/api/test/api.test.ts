// Integrationstests: echte Hono-App gegen eine In-Memory-PGlite-Datenbank mit fester Uhr.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { erstelleApp } from '../src/app.ts';
import { migriere, verbinde } from '../src/db/client.ts';
import { seed } from '../src/db/seed.ts';
import { JETZT, testApp } from './hilfen.ts';

let t: Awaited<ReturnType<typeof testApp>>;
const anfrage = (methode: string, pfad: string, body?: unknown) => t.anfrage(methode, pfad, body);

const joghurt = {
  ean: '4099999999996',
  name: 'Testjoghurt 500 g',
  kategorie: 'Kühlregal',
  einkaufspreisCent: 50,
  verkaufspreisCent: 100,
  sicherheitsbestand: 2,
  lieferzeitTage: 2,
  haltbarkeitTage: 14,
};

beforeAll(async () => {
  t = await testApp();
});
afterAll(() => t.schliessen());

describe('Artikel und Wareneingang', () => {
  let artikelId: number;

  it('legt einen Artikel an und verhindert doppelte EANs', async () => {
    const neu = await anfrage('POST', '/api/artikel', joghurt);
    expect(neu.status).toBe(201);
    artikelId = neu.daten.id;

    const doppelt = await anfrage('POST', '/api/artikel', joghurt);
    expect(doppelt.status).toBe(409);
    expect(doppelt.daten.fehler).toContain('existiert bereits');
  });

  it('validiert Eingaben mit verständlicher Fehlermeldung', async () => {
    const r = await anfrage('POST', '/api/artikel', { ...joghurt, ean: 'abc' });
    expect(r.status).toBe(400);
    expect(r.daten.fehler).toContain('ean');
  });

  it('verlangt für MHD-Artikel ein MHD und lehnt vergangene Daten ab', async () => {
    expect((await anfrage('POST', '/api/lager/wareneingang', { artikelId, menge: 5 })).status).toBe(400);
    const vergangen = await anfrage('POST', '/api/lager/wareneingang', { artikelId, menge: 5, mhd: '2026-03-01' });
    expect(vergangen.daten.fehler).toContain('Vergangenheit');
  });

  it('bucht zwei Chargen ein und zeigt den Bestand', async () => {
    await anfrage('POST', '/api/lager/wareneingang', { artikelId, menge: 10, mhd: '2026-03-20' });
    await anfrage('POST', '/api/lager/wareneingang', { artikelId, menge: 4, mhd: '2026-03-11' });

    const liste = await anfrage('GET', '/api/artikel');
    const eintrag = liste.daten.find((a: { id: number }) => a.id === artikelId);
    expect(eintrag.bestand).toBe(14);
    expect(eintrag.naechstesMhd).toBe('2026-03-11');
    expect(eintrag.mhdStatus).toBe('kritisch');
  });

  it('verkauft nach FEFO – die Charge mit dem früheren MHD zuerst', async () => {
    const r = await anfrage('POST', '/api/lager/verkauf', { artikelId, menge: 6 });
    expect(r.status).toBe(201);
    expect(r.daten.entnahmen.map((e: { menge: number }) => e.menge)).toEqual([4, 2]);

    const detail = await anfrage('GET', `/api/artikel/${artikelId}`);
    expect(detail.daten.chargen).toHaveLength(1);
    expect(detail.daten.chargen[0].menge).toBe(8);
    expect(detail.daten.bewegungen.filter((b: { typ: string }) => b.typ === 'VERKAUF')).toHaveLength(2);
  });

  it('lehnt Verkäufe ab, die den Bestand übersteigen', async () => {
    const r = await anfrage('POST', '/api/lager/verkauf', { artikelId, menge: 100 });
    expect(r.status).toBe(409);
  });

  it('liefert 404 für unbekannte Artikel', async () => {
    expect((await anfrage('GET', '/api/artikel/9999')).status).toBe(404);
  });
});

describe('MHD-Monitor', () => {
  it('schlägt Rabatte vor, setzt sie und rechnet sie beim Verkauf ein', async () => {
    const a = await anfrage('POST', '/api/artikel', { ...joghurt, ean: '4088888888886', name: 'Testmilch' });
    await anfrage('POST', '/api/lager/wareneingang', { artikelId: a.daten.id, menge: 3, mhd: '2026-03-11' });

    const liste = await anfrage('GET', '/api/mhd?maxTage=2');
    const eintrag = liste.daten.find((m: { artikelId: number }) => m.artikelId === a.daten.id);
    expect(eintrag.restTage).toBe(1);
    expect(eintrag.rabattVorschlag).toBe(50);

    await anfrage('POST', `/api/mhd/chargen/${eintrag.chargeId}/rabatt`, { rabattProzent: 50 });
    await anfrage('POST', '/api/lager/verkauf', { artikelId: a.daten.id, menge: 1 });

    const dashboard = await anfrage('GET', '/api/dashboard');
    expect(dashboard.daten.kennzahlen.gerettetCent).toBe(50); // 1 Stück × 50 ct EK
  });

  it('schreibt eine Charge mit Grund ab', async () => {
    const liste = await anfrage('GET', '/api/mhd?maxTage=30');
    const c = liste.daten[0];
    const r = await anfrage('POST', `/api/mhd/chargen/${c.chargeId}/abschrift`, { menge: 1, grund: 'Beschädigt' });
    expect(r.status).toBe(200);
    const zuViel = await anfrage('POST', `/api/mhd/chargen/${c.chargeId}/abschrift`, {
      menge: 999,
      grund: 'Beschädigt',
    });
    expect(zuViel.status).toBe(400);
  });

  it('erlaubt jede Tagesgrenze in den Rabattregeln nur einmal', async () => {
    const r = await anfrage('PUT', '/api/rabattregeln', {
      regeln: [
        { maxRestTage: 2, rabattProzent: 30 },
        { maxRestTage: 2, rabattProzent: 40 },
      ],
    });
    expect(r.status).toBe(400);
  });
});

describe('Bestellungen', () => {
  it('legt eine Bestellung an und bucht die Lieferung als neue Chargen ein', async () => {
    const liste = await anfrage('GET', '/api/artikel');
    const artikelId = liste.daten[0].id;
    const vorher = liste.daten[0].bestand;

    const b = await anfrage('POST', '/api/bestellungen', {
      positionen: [
        { artikelId, menge: 5 },
        { artikelId, menge: 5 },
      ],
    });
    expect(b.status).toBe(201);
    expect(b.daten.anzahlPositionen).toBe(1); // gleiche Artikel zusammengefasst

    const offen = await anfrage('GET', '/api/artikel');
    expect(offen.daten[0].offeneMenge).toBe(10);

    expect((await anfrage('POST', `/api/bestellungen/${b.daten.id}/lieferung`, {})).status).toBe(200);
    expect((await anfrage('POST', `/api/bestellungen/${b.daten.id}/lieferung`, {})).status).toBe(409);

    const nachher = await anfrage('GET', '/api/artikel');
    expect(nachher.daten[0].bestand).toBe(vorher + 10);
    expect(nachher.daten[0].offeneMenge).toBe(0);
  });
});

describe('Storno', () => {
  it('storniert eine offene Bestellung, danach ist sie nicht mehr unterwegs', async () => {
    const artikelId = await t.neuerArtikel();
    const b = await anfrage('POST', '/api/bestellungen', { positionen: [{ artikelId, menge: 7 }] });
    expect((await anfrage('GET', `/api/artikel/${artikelId}`)).daten.artikel.offeneMenge).toBe(7);

    expect((await anfrage('POST', `/api/bestellungen/${b.daten.id}/storno`)).status).toBe(200);
    expect((await anfrage('GET', `/api/artikel/${artikelId}`)).daten.artikel.offeneMenge).toBe(0);

    const liste = await anfrage('GET', '/api/bestellungen');
    const eintrag = liste.daten.find((x: { id: number }) => x.id === b.daten.id);
    expect(eintrag.status).toBe('STORNIERT');
    expect(eintrag.storniertAm).toBe(JETZT.toISOString());
  });

  it('lässt sich nach Storno oder Lieferung nicht mehr ändern', async () => {
    const artikelId = await t.neuerArtikel();
    const neu = () => anfrage('POST', '/api/bestellungen', { positionen: [{ artikelId, menge: 1 }] });

    const storniert = (await neu()).daten.id;
    await anfrage('POST', `/api/bestellungen/${storniert}/storno`);
    const lieferung = await anfrage('POST', `/api/bestellungen/${storniert}/lieferung`, {});
    expect(lieferung.status).toBe(409);
    expect(lieferung.daten.fehler).toContain('storniert');

    const geliefert = (await neu()).daten.id;
    await anfrage('POST', `/api/bestellungen/${geliefert}/lieferung`, {});
    expect((await anfrage('POST', `/api/bestellungen/${geliefert}/storno`)).status).toBe(409);
    expect((await anfrage('POST', '/api/bestellungen/9999/storno')).status).toBe(404);
  });
});

describe('Teillieferung', () => {
  it('übernimmt abweichende Mengen und das MHD vom Etikett', async () => {
    const [brot, milch, tofu] = [await t.neuerArtikel(), await t.neuerArtikel(), await t.neuerArtikel()];
    const b = await anfrage('POST', '/api/bestellungen', {
      positionen: [brot, milch, tofu].map((artikelId) => ({ artikelId, menge: 10 })),
    });
    const r = await anfrage('POST', `/api/bestellungen/${b.daten.id}/lieferung`, {
      abweichungen: [
        { artikelId: brot, menge: 8, mhd: '2026-03-14' },
        { artikelId: milch, menge: 0 },
      ],
    });
    expect(r.daten.eingebuchtePositionen).toBe(2);

    const chargen = async (id: number) => (await anfrage('GET', `/api/artikel/${id}`)).daten.chargen;
    expect(await chargen(brot)).toMatchObject([{ menge: 8, mhd: '2026-03-14' }]);
    expect(await chargen(milch)).toEqual([]);
    expect(await chargen(tofu)).toMatchObject([{ menge: 10, mhd: '2026-03-24' }]); // heute + 14 Tage

    const liste = await anfrage('GET', '/api/bestellungen');
    const { positionen } = liste.daten.find((x: { id: number }) => x.id === b.daten.id);
    expect(positionen.map((p: { gelieferteMenge: number }) => p.gelieferteMenge)).toEqual([8, 0, 10]);
  });

  it('bucht bei einem Fehler gar nichts ein', async () => {
    const [a, b] = [await t.neuerArtikel(), await t.neuerArtikel()];
    const best = await anfrage('POST', '/api/bestellungen', {
      positionen: [
        { artikelId: a, menge: 5 },
        { artikelId: b, menge: 5 },
      ],
    });
    const pfad = `/api/bestellungen/${best.daten.id}/lieferung`;
    const alt = await anfrage('POST', pfad, { abweichungen: [{ artikelId: b, menge: 5, mhd: '2026-03-01' }] });
    expect(alt.status).toBe(400);
    expect((await anfrage('GET', `/api/artikel/${a}`)).daten.artikel.bestand).toBe(0);
    const fremd = await anfrage('POST', pfad, { abweichungen: [{ artikelId: 9999, menge: 1 }] });
    expect(fremd.status).toBe(400);
  });
});

describe('Inventur', () => {
  it('bucht Differenzen als Korrektur und lässt stimmende Chargen in Ruhe', async () => {
    const artikelId = await t.neuerArtikel({ einkaufspreisCent: 50 });
    for (const [menge, mhd] of [
      [10, '2026-03-20'],
      [6, '2026-03-21'],
      [4, '2026-03-22'],
    ]) {
      await anfrage('POST', '/api/lager/wareneingang', { artikelId, menge, mhd });
    }
    const liste = (await anfrage('GET', '/api/inventur')).daten.filter(
      (z: { artikelId: number }) => z.artikelId === artikelId,
    );
    const gezaehlt = [7, 6, 5];
    const zaehlungen = liste.map((z: { mhd: string; menge: number }, i: number) => ({
      artikelId,
      mhd: z.mhd,
      erwartet: z.menge,
      gezaehlt: gezaehlt[i],
    }));

    const r = await anfrage('POST', '/api/inventur', { zaehlungen });
    expect(r.daten).toEqual({ gezaehlt: 3, abweichungen: 2, differenzCent: -100 }); // −3 und +1 à 50 ct

    const { artikel, bewegungen } = (await anfrage('GET', `/api/artikel/${artikelId}`)).daten;
    expect(artikel.bestand).toBe(18);
    const korrekturen = bewegungen.filter((b: { typ: string }) => b.typ === 'KORREKTUR');
    expect(korrekturen.map((b: { menge: number }) => b.menge).sort()).toEqual([-3, 1]);

    // Dieselbe Zählung noch einmal: Der Bestand passt nicht mehr zur Erwartung.
    expect((await anfrage('POST', '/api/inventur', { zaehlungen })).status).toBe(409);
  });

  it('fasst Lieferungen zusammen, die man im Regal nicht unterscheiden kann', async () => {
    const artikelId = await t.neuerArtikel({ haltbarkeitTage: null });
    await anfrage('POST', '/api/lager/wareneingang', { artikelId, menge: 5 });
    await anfrage('POST', '/api/lager/wareneingang', { artikelId, menge: 35 });
    const zeilen = (await anfrage('GET', '/api/inventur')).daten.filter(
      (z: { artikelId: number }) => z.artikelId === artikelId,
    );
    expect(zeilen).toMatchObject([{ mhd: null, menge: 40 }]);

    // 7 fehlen: die alte Charge (5) ist leer, die neue verliert 2
    const zaehlungen = [{ artikelId, mhd: null, erwartet: 40, gezaehlt: 33 }];
    expect((await anfrage('POST', '/api/inventur', { zaehlungen })).status).toBe(201);
    const { chargen } = (await anfrage('GET', `/api/artikel/${artikelId}`)).daten;
    expect(chargen.map((c: { menge: number }) => c.menge)).toEqual([33]);
  });
});

describe('Artikel bearbeiten', () => {
  it('ändert Stammdaten und verhindert doppelte EANs', async () => {
    const id = await t.neuerArtikel();
    const geaendert = { ...joghurt, ean: '4077777777776', name: 'Neuer Name', verkaufspreisCent: 129, aktiv: true };
    const r = await anfrage('PUT', `/api/artikel/${id}`, geaendert);
    expect(r.status).toBe(200);
    expect(r.daten).toMatchObject({ id, name: 'Neuer Name', verkaufspreisCent: 129 });

    expect((await anfrage('PUT', `/api/artikel/${id}`, { ...geaendert, ean: joghurt.ean })).status).toBe(409);
    expect((await anfrage('PUT', '/api/artikel/9999', { ...geaendert, ean: '96385074' })).status).toBe(404);
  });

  it('schlägt ausgelistete Artikel nicht mehr zur Bestellung vor', async () => {
    const id = await t.neuerArtikel({ sicherheitsbestand: 5 });
    const vorgeschlagen = async () =>
      (await anfrage('GET', '/api/bestellungen/vorschlaege')).daten.some(
        (v: { artikelId: number }) => v.artikelId === id,
      );
    expect(await vorgeschlagen()).toBe(true);

    const daten = { ...joghurt, ean: '4066666666666', aktiv: false };
    expect((await anfrage('PUT', `/api/artikel/${id}`, daten)).status).toBe(200);
    expect(await vorgeschlagen()).toBe(false);
    const bestellung = await anfrage('POST', '/api/bestellungen', { positionen: [{ artikelId: id, menge: 1 }] });
    expect(bestellung.daten.fehler).toContain('ausgelistet');
  });
});

describe('Rabattvorschlag mit Prognose', () => {
  it('schlägt keinen Rabatt vor, wenn sich die Ware ohnehin rechtzeitig verkauft', async () => {
    const artikelId = await t.neuerArtikel();
    await anfrage('POST', '/api/lager/wareneingang', { artikelId, menge: 60, mhd: '2026-03-12' });
    const eintrag = async () =>
      (await anfrage('GET', '/api/mhd?maxTage=5')).daten.find((m: { artikelId: number }) => m.artikelId === artikelId);
    expect(await eintrag()).toMatchObject({ prognoseRest: 60, rabattVorschlag: 30, risikoCent: 3000 });

    await anfrage('POST', '/api/lager/verkauf', { artikelId, menge: 49 }); // neu im Sortiment: 49 / 7 = 7 am Tag
    expect(await eintrag()).toMatchObject({ menge: 11, prognoseRest: 0, rabattVorschlag: 0, risikoCent: 0 });
  });
});

describe('Alle Rabattvorschläge übernehmen', () => {
  it('setzt offene Vorschläge und senkt nie einen höheren Rabatt', async () => {
    const [a, b] = [await t.neuerArtikel(), await t.neuerArtikel()];
    const c1 = await anfrage('POST', '/api/lager/wareneingang', { artikelId: a, menge: 4, mhd: '2026-03-12' });
    const c2 = await anfrage('POST', '/api/lager/wareneingang', { artikelId: b, menge: 4, mhd: '2026-03-12' });
    await anfrage('POST', `/api/mhd/chargen/${c2.daten.id}/rabatt`, { rabattProzent: 70 });

    expect((await anfrage('POST', '/api/mhd/vorschlaege-uebernehmen')).daten.anzahl).toBeGreaterThan(0);
    const { daten } = await anfrage('GET', '/api/mhd?maxTage=5');
    const rabatt = (id: number) => daten.find((m: { chargeId: number }) => m.chargeId === id).rabattProzent;
    expect(rabatt(c1.daten.id)).toBe(30);
    expect(rabatt(c2.daten.id)).toBe(70);
    expect((await anfrage('POST', '/api/mhd/vorschlaege-uebernehmen')).daten.anzahl).toBe(0);
  });
});

describe('Auswertung', () => {
  it('ist in sich stimmig: Kategorien, Artikel und Tage ergeben dieselbe Summe', async () => {
    const d = await verbinde('memory');
    await migriere(d);
    await seed(d.db, JETZT);
    const app = erstelleApp({ db: d.db, jetzt: () => JETZT });
    type Posten = { umsatzCent: number; rohertragCent: number };
    const summe = (liste: Posten[], feld: keyof Posten) => liste.reduce((s, x) => s + x[feld], 0);

    for (const tage of [7, 30, 90]) {
      const a = (await (await app.request(`/api/auswertung?tage=${tage}`)).json()) as {
        gesamt: Posten;
        davor: Posten | null;
        verlauf: Posten[];
        kategorien: Posten[];
        artikel: Posten[];
      };
      expect(a.verlauf).toHaveLength(tage);
      for (const liste of [a.verlauf, a.kategorien, a.artikel]) {
        expect(summe(liste, 'umsatzCent')).toBe(a.gesamt.umsatzCent);
        expect(summe(liste, 'rohertragCent')).toBe(a.gesamt.rohertragCent);
      }
      expect(a.davor === null).toBe(tage === 90); // die 90 Tage davor sind nicht erfasst
    }
    await d.schliessen();
  });
});

describe('Testdaten', () => {
  it('ergeben im Dashboard und in der Artikelliste denselben Umsatz – an jedem Wochentag', async () => {
    for (const tag of ['2026-03-10', '2026-03-12', '2026-12-30']) {
      const jetzt = new Date(`${tag}T10:00:00+01:00`);
      const d = await verbinde('memory');
      await migriere(d);
      await seed(d.db, jetzt);
      const app = erstelleApp({ db: d.db, jetzt: () => jetzt });
      const dashboard = (await (await app.request('/api/dashboard')).json()) as { kennzahlen: { umsatzCent: number } };
      const artikel = (await (await app.request('/api/artikel')).json()) as { umsatz30Cent: number }[];
      const summe = artikel.reduce((s, a) => s + a.umsatz30Cent, 0);
      expect(summe, tag).toBe(dashboard.kennzahlen.umsatzCent);
      await d.schliessen();
    }
  });

  it('erzeugen einen stimmigen Datenbestand', async () => {
    const db2 = await verbinde('memory');
    await migriere(db2);
    const info = await seed(db2.db, JETZT);
    const app2 = erstelleApp({ db: db2.db, jetzt: () => JETZT });

    const artikel = (await (await app2.request('/api/artikel')).json()) as { bestand: number; abc: string }[];
    expect(artikel).toHaveLength(info.artikel);
    expect(artikel.every((a) => a.bestand >= 0)).toBe(true);
    expect(new Set(artikel.map((a) => a.abc))).toEqual(new Set(['A', 'B', 'C']));

    const dashboard = (await (await app2.request('/api/dashboard')).json()) as { kennzahlen: { umsatzCent: number } };
    expect(dashboard.kennzahlen.umsatzCent).toBeGreaterThan(0);
    await db2.schliessen();
  });
});
