// Vaste regels: voorspelbaar, uitlegbaar en testbaar.
const REGELS = [
  { naam: "haast", punten: 2, uitleg: "Het bericht wil dat je snel iets doet.",
    test: (t) => /\b(dringend|onmiddellijk|meteen|(binnen|nog) (de )?\d+ ?(uur|uren|u|minuten|min)|vandaag nog|laatste (kans|waarschuwing|herinnering)|urgent|verloopt|verlopen)\b/i.test(t) },
  { naam: "dreiging", punten: 2, uitleg: "Het bericht maakt je bang.",
    test: (t) => /\b(geblokkeerd|blokkeren|afgesloten|opgeschort|boete|deurwaarder|gerechtelijke|verlies je|vervalt|gelekt|gehackt)\b/i.test(t) },
  { naam: "geheime_gegevens", punten: 3, uitleg: "Het bericht vraagt of noemt geheime gegevens.",
    test: (t) => /\b(pincode|wachtwoord(en)?|(bank)?kaartnummer|rekeningnummer|bankgegevens|kaartlezer|beveiligingscode|verificatiecode|bevestig (je|uw) (gegevens|identiteit)|itsme)\b/i.test(t) },
  { naam: "prijs_of_terugbetaling", punten: 2, uitleg: "Het bericht belooft een prijs of geld.",
    test: (t) => /\b(gewonnen|jij wint|je wint|u wint|winnaar|gratis|terugbetaling|cadeaubon)\b/i.test(t) },
  { naam: "bedrag", punten: 1, uitleg: "Er staat een bedrag in het bericht.",
    test: (t) => /(€ ?\d|\d ?(€|euro\b|eur\b))/i.test(t) },
  { naam: "nieuw_nummer", punten: 3, uitleg: "Iemand zegt dat hij een nieuw nummer heeft. Bel eerst het oude nummer.",
    test: (t) => /\bnieuwe? (gsm-?|telefoon)?nummer\b/i.test(t) },
  { naam: "vage_aanspreking", punten: 1, uitleg: "Het bericht noemt je naam niet.",
    test: (t) => /\b(beste|geachte) (klant|gebruiker|heer\/mevrouw|student)\b/i.test(t) },
];

const VERKORTERS = ["bit.ly", "tinyurl.com", "t.co", "goo.gl", "is.gd", "cutt.ly"];
const VREEMDE_EINDES = /\.(xyz|top|click|icu|shop|online|site|info|live|buzz)$/i;

// Zonder http:// telt iets alleen als link als het einde bekend is.
// Zo wordt "na school.Neem je bal mee" geen link.
const BEKENDE_EINDES = /\.(be|nl|com|net|org|eu|io|co|ly|gd|me|gl|brussels|vlaanderen|xyz|top|click|icu|shop|online|site|info|live|buzz)$/i;

export function hostsIn(tekst) {
  const vondsten = tekst.matchAll(/(?<![@\w.-])(https?:\/\/)?((?:[a-z0-9-]+\.)+[a-z0-9-]+)(?![\w@-])/gi);
  return [...vondsten]
    .filter(([, http, host]) => http || BEKENDE_EINDES.test(host))
    .map(([, , host]) => host.toLowerCase());
}

const verdachteHost = (h) =>
  VERKORTERS.includes(h) || VREEMDE_EINDES.test(h) || /^[\d.]+$/.test(h) || h.includes("xn--") ||
  (h.match(/-/g) ?? []).length >= 2 || /\.(be|com|nl)\./.test(h);

export function zoekSignalen({ bericht, afzender = "" }) {
  const signalen = REGELS.filter((r) => r.test(bericht)).map(({ naam, punten, uitleg }) => ({ naam, punten, uitleg }));
  const hosts = hostsIn(bericht);
  if (hosts.some(verdachteHost))
    signalen.push({ naam: "vreemde_link", punten: 3, uitleg: "De link ziet er vreemd uit." });
  else if (hosts.length)
    signalen.push({ naam: "link", punten: 1, uitleg: "Er staat een link in het bericht." });
  const domein = afzender.split("@")[1]?.replace(/>.*$/, "").trim().toLowerCase();
  if (domein && verdachteHost(domein))
    signalen.push({ naam: "vreemde_afzender", punten: 3, uitleg: "Het adres van de afzender ziet er vreemd uit." });
  return signalen;
}

export const scoreVan = (signalen) => signalen.reduce((som, s) => som + s.punten, 0);
export const oordeelVan = (score) => (score >= 5 ? "hoog" : score >= 2 ? "midden" : "laag");
