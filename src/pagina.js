export const startpagina = `<!doctype html>
<html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>PhishUitleg API</title>
<style>
body{font:17px/1.55 system-ui,sans-serif;max-width:44rem;margin:0 auto;padding:2rem 1.2rem;color:#16243a;background:#fff}
h1{margin:0 0 .3rem}label{display:block;font-weight:600;margin:1rem 0 .3rem}
textarea,input{width:100%;box-sizing:border-box;font:inherit;padding:.6rem;border:1px solid #8794a8;border-radius:6px}
button{font:inherit;font-weight:600;margin-top:1rem;padding:.6rem 1.2rem;border:0;border-radius:6px;background:#1565c0;color:#fff;cursor:pointer}
button:disabled{opacity:.6}pre{background:#f1f4f8;padding:1rem;border-radius:6px;overflow:auto;font-size:14px}
#uit{margin-top:1.2rem;border-left:5px solid #8794a8;padding:.1rem 1rem}#uit:empty{display:none}
#uit.hoog{border-color:#c62828}#uit.midden{border-color:#e08600}#uit.laag{border-color:#2e7d32}
</style></head><body>
<h1>PhishUitleg API</h1>
<p>Plak een verdacht bericht. De API legt in eenvoudig Nederlands uit waar je op moet letten. Zet geen namen, codes of rekeningnummers in de tekst: die gaat naar een AI-model.</p>
<label for="b">Bericht</label><textarea id="b" rows="5" maxlength="2000">Beste klant, je pakje wacht. Betaal binnen 24 uur € 1,99 via pakje-betaal-nu.xyz of het gaat terug.</textarea>
<label for="a">Afzender (mag leeg)</label><input id="a" maxlength="200">
<button id="k">Controleer</button><div id="uit" aria-live="polite"></div>
<h2>Gebruik</h2>
<pre>POST /api/analyse
Content-Type: application/json

{ "bericht": "tekst (5 tot 2000 tekens)", "afzender": "optioneel" }</pre>
<p>Antwoord: <code>risico</code> (laag, midden, hoog), <code>score_regels</code>, <code>signalen</code>, <code>uitleg</code>, <code>advies</code> en <code>bron</code>. Limiet: 10 aanvragen per minuut. <code>GET /api/status</code> toont of de API draait.</p>
<p>De API kan fouten maken en is geen garantie. Berichten worden niet bewaard door deze API.</p>
<script>
const $=i=>document.getElementById(i);
$("k").onclick=async()=>{const u=$("uit");$("k").disabled=true;u.className="";u.textContent="Even kijken...";
try{const r=await fetch("/api/analyse",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({bericht:$("b").value,afzender:$("a").value})});
const d=await r.json();u.textContent="";const p=(e,t)=>{const x=document.createElement(e);x.textContent=t;u.append(x);return x};
if(!r.ok){p("p",d.fout.melding)}else{u.className=d.risico;p("h3","Risico: "+d.risico);p("p",d.uitleg);const l=p("ul","");d.advies.forEach(t=>{const i=document.createElement("li");i.textContent=t;l.append(i)})}}
catch{u.textContent="Er ging iets mis. Probeer opnieuw."}$("k").disabled=false};
</script></body></html>`;
