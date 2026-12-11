import fs from "node:fs/promises";

const key = process.env.APISPORTS_KEY;
const outputPath = new URL("../data/fixtures.json", import.meta.url);

if (!key) {
  console.log("APISPORTS_KEY non configurata. Nessuna chiamata API eseguita e nessun costo generato.");
  process.exit(0);
}

const timezone = "Europe/Rome";
const dateInRome = (date) => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return values.year + "-" + values.month + "-" + values.day;
};

function addDays(iso, amount) {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + amount, 12));
  return date.toISOString().slice(0, 10);
}

const today = dateInRome(new Date());
const dates = Array.from({ length: 7 }, (_, index) => addDays(today, index));
const allFixtures = [];

for (const date of dates) {
  const url = new URL("https://v3.football.api-sports.io/fixtures");
  url.searchParams.set("date", date);
  url.searchParams.set("timezone", timezone);

  let response;
  for (let attempt = 0; attempt < 3; attempt++) {
    response = await fetch(url, { headers: { "x-apisports-key": key } });
    if (response.status !== 429 && response.status < 500) break;
    const wait = Number(response.headers.get("retry-after") || 60);
    console.log("API temporaneamente occupata (" + response.status + "); attendo " + wait + "s.");
    await new Promise(resolve => setTimeout(resolve, Math.min(wait, 120) * 1000));
  }
  if (!response.ok) {
    const body = await response.text();
    throw new Error("API-Football " + response.status + " per " + date + ": " + body.slice(0, 500));
  }

  const payload = await response.json();
  if (payload.errors && Object.keys(payload.errors).length) {
    throw new Error("Errore API-Football: " + JSON.stringify(payload.errors));
  }

  for (const item of payload.response || []) {
    const fixture = item.fixture || {};
    const league = item.league || {};
    const teams = item.teams || {};
    const goals = item.goals || {};
    allFixtures.push({
      id: fixture.id, date: fixture.date, timestamp: fixture.timestamp,
      status: fixture.status?.long || fixture.status?.short || "Programmata",
      status_short: fixture.status?.short || null,
      venue: fixture.venue?.name || null, city: fixture.venue?.city || null,
      league: league.name || "Competizione", league_id: league.id || null,
      country: league.country || "", round: league.round || null,
      home: teams.home?.name || "Casa", away: teams.away?.name || "Trasferta",
      home_logo: teams.home?.logo || null, away_logo: teams.away?.logo || null,
      goals_home: goals.home ?? null, goals_away: goals.away ?? null
    });
  }
  await new Promise(resolve => setTimeout(resolve, 6500));
}

allFixtures.sort((a, b) => new Date(a.date) - new Date(b.date));
const output = {
  provider: "API-Football", plan: "free", timezone,
  generated_at: new Date().toISOString(), dates,
  request_count: dates.length, fixtures: allFixtures
};
await fs.mkdir(new URL("../data/", import.meta.url), { recursive: true });
await fs.writeFile(outputPath, JSON.stringify(output, null, 2) + "\n");
console.log("Salvate " + allFixtures.length + " partite con " + dates.length + " richieste API.");
