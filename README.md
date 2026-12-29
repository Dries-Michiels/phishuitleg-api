# PhishUitleg API

Een publieke API die verdachte berichten uitlegt in eenvoudig Nederlands (A2). Gemaakt voor jongeren die nog Nederlands leren.

**Live:** `https://JOUW-DOMEIN` (vervang na het online zetten)

## Hoe werkt het?

1. Vaste regels zoeken signalen: haast, dreiging, geheime gegevens, een prijs of terugbetaling, een bedrag, een nieuw nummer, een vage aanspreking, en een vreemde link of afzender.
2. Een taalmodel (standaard Mistral Small) schrijft een eenvoudige uitleg.
3. De AI mag het risico verhogen, maar nooit verlagen. Valt de AI uit, dan antwoordt de API met de vaste regels.

## Gebruik

`POST /api/analyse`

| Veld | Type | Verplicht | Regels |
|---|---|---|---|
| `bericht` | tekst | ja | 5 tot 2000 tekens |
| `afzender` | tekst | nee | maximaal 200 tekens |

```bash
curl -X POST https://JOUW-DOMEIN/api/analyse \
  -H "Content-Type: application/json" \
  -d '{"bericht":"Beste klant, betaal binnen 24 uur € 1,99 via pakje-betaal-nu.xyz of je pakje gaat terug."}'
```

Voorbeeldantwoord (zonder AI, dus met `bron: "regels"`):

```json
{
  "risico": "hoog",
  "score_regels": 7,
  "signalen": [
    {
      "naam": "haast",
      "punten": 2,
      "uitleg": "Het bericht wil dat je snel iets doet."
    },
    {
      "naam": "bedrag",
      "punten": 1,
      "uitleg": "Er staat een bedrag in het bericht."
    },
    {
      "naam": "vage_aanspreking",
      "punten": 1,
      "uitleg": "Het bericht noemt je naam niet."
    },
    {
      "naam": "vreemde_link",
      "punten": 3,
      "uitleg": "De link ziet er vreemd uit."
    }
  ],
  "uitleg": "Let op. Het bericht wil dat je snel iets doet. Er staat een bedrag in het bericht. Het bericht noemt je naam niet. De link ziet er vreemd uit.",
  "advies": [
    "Klik niet op de link.",
    "Geef geen codes of wachtwoorden.",
    "Stuur het bericht door naar verdacht@safeonweb.be.",
    "Verwijder het bericht daarna."
  ],
  "bron": "regels"
}
```

`GET /api/status` toont of de API draait. `GET /` toont documentatie en een testformulier.

| Code | Betekenis |
|---|---|
| 400 | Ongeldige JSON of invoer |
| 405 | Verkeerde methode, gebruik POST |
| 413 | Aanvraag te groot |
| 429 | Meer dan 10 aanvragen per minuut |

## Beveiliging en privacy

- Limiet van 10 aanvragen per minuut per IP-adres.
- Controle op type en lengte van alle invoer.
- Het bericht gaat als data naar het model, met de opdracht om instructies erin te negeren.
- De API bewaart of logt geen berichten. Het bericht gaat wel naar de AI-dienst (standaard Mistral).

## Zelf draaien

Je hebt Node.js 22 of hoger nodig, of Docker. Er zijn geen extra pakketten.

```bash
npm test
cp .env.example .env   # vul je AI-sleutel in
npm run dev            # http://localhost:3000
```

| Variabele | Verplicht | Uitleg |
|---|---|---|
| `AI_KEY` | voor de AI | API-sleutel van de AI-dienst |
| `AI_MODEL` | nee | Standaard `mistral-small-latest` |
| `AI_URL` | nee | Andere dienst met een OpenAI-compatibele API |
| `PORT` | nee | Standaard 3000 |
| `ACHTER_CLOUDFLARE` | nee | `true` als de Cloudflare-proxy voor de server staat |

Zonder AI-sleutel werkt de API met de vaste regels.

Met Docker:

```bash
docker build -t phishuitleg-api .
docker run -p 3000:3000 --env-file .env phishuitleg-api
```

## Beperkingen

De API kan fouten maken. Een laag risico is geen garantie dat een bericht veilig is.

Is de limiet van de AI-dienst bereikt, dan antwoordt de API met de vaste regels.

## Hulpmiddelen

Ontwikkeld met hulp van Claude (Anthropic).
