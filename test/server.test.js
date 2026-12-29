import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { maakServer, maakLimiet } from "../src/server.js";

const luister = (s) => new Promise((ok) => s.listen(0, "127.0.0.1", () => ok(`http://127.0.0.1:${s.address().port}`)));
const VALS = JSON.stringify({ bericht: "Beste klant, betaal binnen 24 uur € 1,99 via pakje-betaal-nu.xyz of je pakje gaat terug." });
const post = (url, body, ip = "1.1.1.1") => fetch(url + "/api/analyse", { method: "POST", body, headers: { "X-Forwarded-For": ip } });

test("server met AI, zonder AI en met limiet", async (t) => {
  let gevraagd, vraag;
  const nep = http.createServer((q, r) => { gevraagd = q; let t = ""; q.on("data", (x) => (t += x)); q.on("end", () => (vraag = JSON.parse(t))); r.setHeader("Content-Type", "application/json");
    r.end(JSON.stringify({ choices: [{ message: { content: '{"risico":"hoog","uitleg":"Klik niet."}' } }] })); });
  const metAI = maakServer({ AI_KEY: "tok", AI_URL: (await luister(nep)) + "/v1/chat/completions" });
  const zonder = maakServer({});
  const [a, b] = [await luister(metAI), await luister(zonder)];
  t.after(() => [nep, metAI, zonder].forEach((s) => { s.closeAllConnections(); s.close(); }));

  const d = await (await post(a, VALS)).json();
  assert.equal(d.bron, "ai+regels");
  assert.equal(d.uitleg, "Klik niet.");
  assert.equal(gevraagd.url, "/v1/chat/completions");
  assert.equal(vraag.model, "openai/gpt-oss-120b");
  assert.equal(vraag.reasoning_effort, "low");
  assert.equal(vraag.response_format.type, "json_object");
  assert.equal(gevraagd.headers.authorization, "Bearer tok");

  const e = await (await post(b, VALS)).json();
  assert.equal(e.bron, "regels");
  assert.equal(e.risico, "hoog");
  assert.equal((await fetch(b + "/api/status")).status, 200);
  assert.match(await (await fetch(b + "/")).text(), /PhishUitleg API/);
  assert.equal((await post(b, "x".repeat(50000))).status, 413);
  assert.equal((await fetch(b + "/api/analyse", { method: "POST" })).status, 400);

  const codes = [];
  for (let i = 0; i < 11; i++) codes.push((await post(b, VALS, `9.9.9.${i}, 5.5.5.5`)).status);
  assert.deepEqual(codes, [...Array(10).fill(200), 429]);
  assert.equal((await post(b, VALS, "6.6.6.6")).status, 200);
});

test("limiet start opnieuw na een minuut", async () => {
  let tijd = 0;
  const l = maakLimiet(1, 60000, () => tijd);
  assert.equal((await l.limit({ key: "a" })).success, true);
  assert.equal((await l.limit({ key: "a" })).success, false);
  tijd = 60001;
  assert.equal((await l.limit({ key: "a" })).success, true);
});
