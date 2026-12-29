import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";
import { hostsIn, zoekSignalen, scoreVan, oordeelVan } from "../src/signalen.js";

const env = (ai, success = true) => ({ AI: { run: ai }, LIMIET: { limit: async () => ({ success }) } });
const stuur = (body, e) =>
  worker.fetch(new Request("https://x.test/api/analyse", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }), e);
const kapot = async () => { throw new Error("weg"); };
const zegt = (risico) => async () => ({ choices: [{ message: { content: JSON.stringify({ risico, uitleg: "AI-uitleg." }) } }] });
const VALS = { bericht: "Beste klant, betaal binnen 24 uur € 1,99 via pakje-betaal-nu.xyz of je pakje gaat terug." };

test("vals bericht: hoog risico met AI-uitleg", async () => {
  const d = await (await stuur(VALS, env(zegt("hoog")))).json();
  assert.equal(d.risico, "hoog"); assert.equal(d.bron, "ai+regels"); assert.equal(d.uitleg, "AI-uitleg.");
});
test("AI kan het risico niet verlagen", async () => {
  const d = await (await stuur(VALS, env(zegt("laag")))).json();
  assert.equal(d.risico, "hoog"); assert.equal(d.bron, "regels");
});
test("AI kan het risico wel verhogen", async () => {
  const d = await (await stuur({ bericht: "Hoi mama, mijn gsm is stuk, dit is mijn nieuw nummer." }, env(zegt("hoog")))).json();
  assert.equal(d.risico, "hoog");
});
test("werkt zonder AI", async () => {
  const r = await stuur(VALS, env(kapot)); assert.equal(r.status, 200);
  assert.equal((await r.json()).bron, "regels");
});
test("gewoon bericht: laag", async () => {
  const d = await (await stuur({ bericht: "Dag Sam, de les start morgen om 9 uur in lokaal 12." }, env(kapot))).json();
  assert.equal(d.risico, "laag");
});
test("invoer wordt gecontroleerd", async () => {
  for (const b of ["{kapot", {}, { bericht: 5 }, { bericht: "a" }, { bericht: "x".repeat(2001) }, { bericht: "geldig bericht", afzender: 3 }, "null"])
    assert.equal((await stuur(b, env(kapot))).status, 400);
  assert.equal((await stuur("x".repeat(10001), env(kapot))).status, 413);
});
test("limiet geeft 429", async () => assert.equal((await stuur(VALS, env(kapot, false))).status, 429));
test("verkeerde methode en pad", async () => {
  assert.equal((await worker.fetch(new Request("https://x.test/api/analyse"), env(kapot))).status, 405);
  assert.equal((await worker.fetch(new Request("https://x.test/bestaat-niet"), env(kapot))).status, 404);
});
test("domein in subdomein en mailadres", () => {
  assert.deepEqual(hostsIn("ga naar https://noordbank.be.hulp-login.com/x"), ["noordbank.be.hulp-login.com"]);
  assert.deepEqual(hostsIn("mail naar info@school.be"), []);
  assert.ok(zoekSignalen({ bericht: "Kijk even", afzender: "Bank <x@noordbank.be.hulp.com>" }).some((s) => s.naam === "vreemde_afzender"));
});
test("vaste regels op voorbeeldberichten", () => {
  const oordeel = (bericht, afzender) => oordeelVan(scoreVan(zoekSignalen({ bericht, afzender })));
  const hoog = [
    ["PakjesPost: je pakje wacht. Betaal binnen 24 uur € 1,99 of het gaat terug: pakjespost-betaal.xyz"],
    ["Beste klant, je rekening is geblokkeerd. Bevestig nu je pincode via de knop.", "Noordbank <veiligheid@noordbank.be.hulp-login.com>"],
    ["PROFICIAT! Jij wint een nieuwe gsm! Stuur je adres en je bankkaartnummer. Nog 10 minuten!"],
    ["Uw itsme-account verloopt. Vernieuw via https://itsme-update.com/be"],
    ["U heeft recht op een terugbetaling van 278,35 EUR. Klik hier: http://185.22.1.9/fin"],
    ["Je wachtwoorden zijn gelekt! Log in op https://bit.ly/3xYz"],
  ];
  const midden = [
    ["Hoi mama, mijn gsm is stuk. Dit is mijn nieuw nummer. Kan jij vandaag 450 euro betalen?"],
    ["Haha ben jij dit in deze video?? kijk-video.click/8812"],
  ];
  const laag = [
    ["Dag Amina, morgen start de les om 9.15 uur in plaats van 8.30 uur. Groeten, het secretariaat", "secretariaat@school-dewijzer.be"],
    ["Herinnering: je hebt een afspraak op dinsdag om 14 uur. Bel ons als je niet kan komen."],
    ["Dag Yusuf, je boek moet voor vrijdag terug. Je kan verlengen op onze website bibzeestad.be"],
    ["Tot straks!Ik kom direct na school.Neem je bal mee."],
    ["De factuur van 45 euro zit in bijlage. Groeten, Jan"],
  ];
  for (const b of hoog) assert.equal(oordeel(...b), "hoog", b[0]);
  for (const b of midden) assert.equal(oordeel(...b), "midden", b[0]);
  for (const b of laag) assert.equal(oordeel(...b), "laag", b[0]);
});
test("onbruikbaar AI-antwoord: terugval op de regels", async () => {
  for (const inhoud of ["geen json", '{"risico":"extreem","uitleg":"x"}', '{"risico":"hoog"}', "null"]) {
    const d = await (await stuur(VALS, env(async () => ({ choices: [{ message: { content: inhoud } }] })))).json();
    assert.equal(d.bron, "regels");
  }
});
