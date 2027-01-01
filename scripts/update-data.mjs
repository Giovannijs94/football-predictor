import fs from "node:fs/promises";

const outputPath = new URL("../data/fixtures.json", import.meta.url);
const season = "2026-27";
const timezone = "Europe/Rome";
const competitions = [
  { file: "it.1.json", country: "Italia", league: "Serie A" },
  { file: "en.1.json", country: "Inghilterra", league: "Premier League" },
  { file: "de.1.json", country: "Germania", league: "Bundesliga" },
  { file: "es.1.json", country: "Spagna", league: "La Liga" },
  { file: "fr.1.json", country: "Francia", league: "Ligue 1" },
  { file: "nl.1.json", country: "Paesi Bassi", league: "Eredivisie" },
  { file: "pt.1.json", country: "Portogallo", league: "Primeira Liga" }
];
const baseUrl = "https://raw.githubusercontent.com/openfootball/football.json/master";

function unixTime(kickoff,file) {
  const timeZone = file === 'en.1.json' ? 'Europe/London' : file === 'pt.1.json' ? 'Europe/Lisbon' : timezone
  const wall = Date.parse(kickoff+'Z')
  const local = new Intl.DateTimeFormat('sv-SE',{timeZone,dateStyle:'short',timeStyle:'medium'}).format(wall)
  return (2*wall-Date.parse(local.replace(' ','T')+'Z'))/1000
}

const fixtures = [];
const sourceChecks = [];

for (const competition of competitions) {
  const url = baseUrl + "/" + season + "/" + competition.file;
  const response = await fetch(url, { signal: AbortSignal.timeout(20000), headers: { accept: "application/json" } });
  if (!response.ok) {
    throw new Error("OpenFootball HTTP " + response.status + " per " + competition.file);
  }
  const payload = await response.json();
  if (!Array.isArray(payload.matches) || payload.matches.length === 0) {
    throw new Error("Nessuna partita trovata in " + competition.file);
  }
  sourceChecks.push({
    file: competition.file,
    competition: payload.name || competition.league,
    match_count: payload.matches.length
  });

  for (const match of payload.matches) {
    if (!match.date || !match.team1 || !match.team2) continue;
    const hasTime = typeof match.time === "string" && /^\d{1,2}:\d{2}$/.test(match.time);
    const score = Array.isArray(match.score?.ft) ? match.score.ft : null;
    const kickoff = hasTime ? match.date + "T" + match.time.padStart(5, "0") + ":00" : match.date;
    fixtures.push({
      id: [competition.file, match.date, match.team1, match.team2].join("_"),
      date: kickoff,
      kickoff_time: hasTime ? match.time.padStart(5, "0") : null,
      timestamp: hasTime ? unixTime(kickoff,competition.file) : null,
      status: score ? "FINISHED" : "SCHEDULED",
      status_short: score ? "FT" : "NS",
      venue: null,
      city: null,
      league: competition.league,
      league_id: competition.file,
      country: competition.country,
      round: match.round || null,
      home: match.team1,
      away: match.team2,
      home_logo: null,
      away_logo: null,
      goals_home: score && Number.isFinite(Number(score[0])) ? Number(score[0]) : null,
      goals_away: score && Number.isFinite(Number(score[1])) ? Number(score[1]) : null
    });
  }
}

fixtures.sort((a, b) => a.date.localeCompare(b.date));
const output = {
  provider: "OpenFootball",
  plan: "free",
  license: "CC0-1.0",
  timezone,
  season,
  generated_at: new Date().toISOString(),
  competitions: sourceChecks,
  request_count: competitions.length,
  fixtures,
  source_note: "Calendari JSON pubblici senza registrazione né chiave API. I dati upstream dipendono da aggiornamenti della community; orari e risultati possono mancare o non essere aggiornati in tempo reale. Competizioni incluse solo quelle presenti nei file della stagione."
};

await fs.mkdir(new URL("../data/", import.meta.url), { recursive: true });
await fs.writeFile(outputPath, JSON.stringify(output) + "\n");
console.log("OpenFootball: salvate " + fixtures.length + " partite da " + sourceChecks.length + " competizioni.");
for (const source of sourceChecks) console.log(source.competition + ": " + source.match_count + " partite");
