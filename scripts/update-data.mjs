import fs from "node:fs/promises";

const token = process.env.FOOTBALL_DATA_TOKEN;
if (!token) throw new Error("Manca il secret GitHub FOOTBALL_DATA_TOKEN.");

const outputPath = new URL("../data/fixtures.json", import.meta.url);
const timezone = "Europe/Rome";
const competitions = ["CL", "PL", "ELC", "BL1", "SA", "PD", "FL1", "DED", "PPL", "BSA", "WC", "EC"];

function dateInRome(date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return values.year + "-" + values.month + "-" + values.day;
}
function addDays(iso, amount) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + amount, 12)).toISOString().slice(0, 10);
}

const today = dateInRome(new Date());
const dates = Array.from({ length: 7 }, (_, index) => addDays(today, index));
const url = new URL("https://api.football-data.org/v4/matches");
url.searchParams.set("dateFrom", dates[0]);
url.searchParams.set("dateTo", dates[dates.length - 1]);
url.searchParams.set("competitions", competitions.join(","));

const response = await fetch(url, {
  headers: { "X-Auth-Token": token, "accept": "application/json" }
});
const body = await response.text();
if (!response.ok) {
  throw new Error("football-data.org HTTP " + response.status + ": " + body.slice(0, 600));
}
const payload = JSON.parse(body);
const fixtures = (payload.matches || []).map(match => ({
  id: String(match.id),
  date: match.utcDate,
  timestamp: Math.floor(new Date(match.utcDate).getTime() / 1000),
  status: match.status || "SCHEDULED",
  status_short: match.status || null,
  venue: match.venue || null,
  city: null,
  league: match.competition?.name || "Competizione",
  league_id: match.competition?.code || null,
  country: match.area?.name || "",
  round: match.matchday ? String(match.matchday) : null,
  home: match.homeTeam?.name || match.homeTeam?.shortName || "Casa",
  away: match.awayTeam?.name || match.awayTeam?.shortName || "Trasferta",
  home_logo: match.homeTeam?.crest || null,
  away_logo: match.awayTeam?.crest || null,
  goals_home: Number.isInteger(match.score?.fullTime?.home) ? match.score.fullTime.home : null,
  goals_away: Number.isInteger(match.score?.fullTime?.away) ? match.score.fullTime.away : null
})).sort((a, b) => new Date(a.date) - new Date(b.date));

const output = {
  provider: "football-data.org",
  plan: "free",
  timezone,
  generated_at: new Date().toISOString(),
  dates,
  request_count: 1,
  competitions,
  fixtures,
  source_note: "Piano gratuito: 12 competizioni, calendario e risultati con aggiornamento ritardato; massimo 10 richieste al minuto."
};

await fs.mkdir(new URL("../data/", import.meta.url), { recursive: true });
await fs.writeFile(outputPath, JSON.stringify(output, null, 2) + "\n");
console.log("Salvate " + fixtures.length + " partite in " + competitions.length + " competizioni con una richiesta football-data.org.");
