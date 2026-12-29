// Draait de API als gewone Node-server, bijvoorbeeld in Docker of Dokploy.
import http from "node:http";
import { pathToFileURL } from "node:url";
import app from "./index.js";

const MAX_BYTES = 40000;

// Telt aanvragen per sleutel (IP-adres) binnen een venster van een minuut.
export function maakLimiet(max = 10, venster = 60000, nu = Date.now) {
  const tellers = new Map();
  return {
    async limit({ key }) {
      const tijd = nu();
      if (tellers.size > 5000) for (const [k, t] of tellers) if (t.einde <= tijd) tellers.delete(k);
      let teller = tellers.get(key);
      if (!teller || teller.einde <= tijd) tellers.set(key, (teller = { aantal: 0, einde: tijd + venster }));
      return { success: ++teller.aantal <= max };
    },
  };
}

// Roept het taalmodel aan. Standaard is dat gpt-oss-120b via Groq, maar elke
// dienst met een OpenAI-compatibele API werkt, ook Ollama op je eigen server.
export function maakAI({ AI_KEY, AI_URL, AI_MODEL }) {
  const url = AI_URL || "https://api.groq.com/openai/v1/chat/completions";
  const model = AI_MODEL || "openai/gpt-oss-120b";
  const extra = model.includes("gpt-oss") ? { reasoning_effort: "low" } : {};
  return {
    async run(invoer) {
      if (!AI_KEY && !AI_URL) throw new Error("AI_KEY ontbreekt");
      const r = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(AI_KEY && { Authorization: `Bearer ${AI_KEY}` }) },
        body: JSON.stringify({ model, ...extra, ...invoer }),
        signal: AbortSignal.timeout(20000),
      });
      if (!r.ok) throw new Error(`de AI-dienst gaf status ${r.status}`);
      return r.json();
    },
  };
}

// De proxy (Traefik) zet het adres van de bezoeker achteraan in X-Forwarded-For.
// Staat Cloudflare er nog voor, zet dan ACHTER_CLOUDFLARE=true.
export function bezoekerIP(req, achterCloudflare) {
  const cf = req.headers["cf-connecting-ip"];
  if (achterCloudflare && cf) return String(cf);
  return req.headers["x-forwarded-for"]?.split(",").at(-1).trim() || req.socket.remoteAddress || "onbekend";
}

export function maakServer(instellingen = process.env) {
  const env = { AI: maakAI(instellingen), LIMIET: maakLimiet() };
  const achterCloudflare = instellingen.ACHTER_CLOUDFLARE === "true";
  return http.createServer(async (req, res) => {
    try {
      const delen = [];
      let grootte = 0;
      for await (const deel of req) {
        grootte += deel.length;
        if (grootte > MAX_BYTES) {
          res.writeHead(413, { "Content-Type": "application/json", Connection: "close" });
          return res.end('{"fout":{"code":"te_groot","melding":"De aanvraag is te groot."}}');
        }
        delen.push(deel);
      }
      const metBody = !["GET", "HEAD"].includes(req.method);
      const antwoord = await app.fetch(
        new Request(new URL(req.url, "http://intern"), {
          method: req.method === "HEAD" ? "GET" : req.method,
          headers: { "X-Bezoeker-IP": bezoekerIP(req, achterCloudflare) },
          body: metBody && grootte ? Buffer.concat(delen) : undefined,
        }),
        env,
      );
      res.writeHead(antwoord.status, Object.fromEntries(antwoord.headers));
      res.end(req.method === "HEAD" ? undefined : Buffer.from(await antwoord.arrayBuffer()));
    } catch (e) {
      console.error("Interne fout:", e.message);
      if (!res.headersSent) res.writeHead(500, { "Content-Type": "application/json" });
      res.end('{"fout":{"code":"interne_fout","melding":"Er ging iets mis."}}');
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const poort = Number(process.env.PORT) || 3000;
  const server = maakServer();
  server.listen(poort, "0.0.0.0", () => console.log(`PhishUitleg API draait op poort ${poort}`));
  for (const s of ["SIGTERM", "SIGINT"]) process.on(s, () => server.close(() => process.exit(0)));
}
