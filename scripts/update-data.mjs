import fs from "node:fs/promises";

const outputPath = new URL("../data/fixtures.json", import.meta.url);
const timezone = "Europe/Rome";
const baseUrl = "https://www.thesportsdb.com/api/v1/json/123/eventsday.php";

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
  const url = new URL(baseUrl);
  url.searchParams.set("d", date);
  url.searchParams.set("s", "Soccer");

  const response = await fetch(url, { headers: { "accept": "application/json" } });
  if (!response.ok) {
    throw new Error("TheSportsDB HTTP " + response.status + " per " + date);
  }

  const payload = await response.json();
  if (typeof payload.events === "string") {
    throw new Error("TheSportsDB ha restituito un errore per " + date + ": " + payload.events);
  }

  for (const item of payload.events || []) {
    const kickoff = item.strTimestamp
      ? new Date(item.strTimestamp.endsWith("Z") ? item.strTimestamp : item.strTimestamp + "Z").toISOString()
      : (item.dateEvent && item.strTime ? item.dateEvent + "T" + item.strTime + ":00Z" : null);
    if (!kickoff) continue;

    const parseScore = value => value === null || value === undefined || value === "" ? null : Number(value);
    allFixtures.push({
      id: item.idEvent,
      date: kickoff,
      timestamp: Math.floor(new Date(kickoff).getTime() / 1000),
      status: item.strStatus || (item.strPostponed === "yes" ? "Rinviata" : "Programmata"),
      status_short: item.strStatus || null,
      venue: item.strVenue || null,
      city: item.strCity || null,
      league: item.strLeague || "Competizione",
      league_id: item.idLeague || null,
      country: item.strCountry || "",
      round: item.intRound || null,
      home: item.strHomeTeam || "Casa",
      away: item.strAwayTeam || "Trasferta",
      home_logo: item.strHomeTeamBadge || null,
      away_logo: item.strAwayTeamBadge || null,
      goals_home: parseScore(item.intHomeScore),
      goals_away: parseScore(item.intAwayScore)
    });
  }

  // The free endpoint has a small per-day result cap; keep requests spaced out.
  await new Promise(resolve => setTimeout(resolve, 1200));
}

const unique = new Map();
for (const fixture of allFixtures) unique.set(String(fixture.id), fixture);
const fixtures = [...unique.values()].sort((a, b) => new Date(a.date) - new Date(b.date));

const output = {
  provider: "TheSportsDB",
  plan: "free",
  timezone,
  generated_at: new Date().toISOString(),
  dates,
  request_count: dates.length,
  fixtures,
  source_limit_note: "Il piano gratuito TheSportsDB limita i risultati di eventsday a 3 eventi per data."
};

await fs.mkdir(new URL("../data/", import.meta.url), { recursive: true });
await fs.writeFile(outputPath, JSON.stringify(output, null, 2) + "\n");
console.log("Salvate " + fixtures.length + " partite con " + dates.length + " richieste TheSportsDB (piano gratuito).");
