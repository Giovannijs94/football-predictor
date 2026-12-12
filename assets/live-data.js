(() => {
  const DATA_URL = "./data/fixtures.json";
  const ITALY_URL = "./data/italy-fixtures.json";
  const RESEARCH_URL = "./data/manual-analysis.json";
  const picker = document.getElementById("date-picker");
  const homePanel = document.querySelector("#home .panel");
  const matchesPanel = document.querySelector("#matches .panel");
  const statusText = document.querySelector(".status span");
  const countMetric = document.querySelector("#home .metric .value");
  const homeTarget = homePanel?.querySelector(".empty")?.parentElement || homePanel;
  const matchesTarget = matchesPanel?.querySelector(".empty")?.parentElement || matchesPanel;
  let dataset = null;
  let italyDataset = {fixtures:[]};
  let research = null;
  const make = (tag, cls, value) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (value !== undefined) node.textContent = value;
    return node;
  };
  const dateLabel = (fixture) => {
    const date = fixture.date?.slice(0, 10);
    if (!date) return "Data da definire";
    const day = new Intl.DateTimeFormat("it-IT", {
      weekday: "short", day: "2-digit", month: "short", timeZone: "UTC"
    }).format(new Date(date + "T12:00:00Z"));
    return day + (fixture.kickoff_time ? " · " + fixture.kickoff_time : " · Orario da definire");
  };
  function renderFixtures(target, date) {
    if (!target) return;
    target.replaceChildren();
    const items = [...(dataset?.fixtures || []), ...(italyDataset?.fixtures || [])].filter(f => f.date?.slice(0, 10) === date);
    if (!items.length) {
      const empty = make("div", "empty");
      empty.append(make("div", "empty-icon", "⚽"));
      empty.append(make("h3", "", dataset?.fixtures?.length ? "Nessuna partita per questa data" : "Calendario non ancora disponibile"));
      empty.append(make("p", "", dataset?.fixtures?.length
        ? "Prova a selezionare un altro giorno."
        : "Il calendario gratuito viene aggiornato automaticamente. La copertura dipende dai dati disponibili nella fonte."));
      target.append(empty);
      return;
    }
    const list = make("div", "fixture-list");
    for (const f of items) {
      const row = make("article", "fixture-row");
      const league = make("div", "fixture-league", (f.country ? f.country + " · " : "") + f.league);
      const teams = make("div", "fixture-teams");
      const home = make("span", "fixture-team", f.home);
      const score = make("strong", "fixture-score",
        f.goals_home === null || f.goals_away === null ? "— : —" : f.goals_home + " : " + f.goals_away);
      const away = make("span", "fixture-team fixture-away", f.away);
      const meta = make("div", "fixture-meta", dateLabel(f) + " · " + (f.status || "Programmata"));
      teams.append(home, score, away);
      row.append(league, teams, meta);
      list.append(row);
    }
    target.append(list);
  }
  function refreshViews() {
    if (!picker) return;
    const day = picker.value;
    if (homeTarget) renderFixtures(homeTarget, day);
    if (matchesTarget) renderFixtures(matchesTarget, day);
    if (countMetric) countMetric.textContent =
      String([...(dataset?.fixtures || []), ...(italyDataset?.fixtures || [])].filter(f => f.date?.slice(0, 10) === day).length);
  }
  async function loadItaly() {
    try { const response=await fetch(ITALY_URL+"?v="+Date.now(),{cache:"no-store"}); if(!response.ok) throw new Error("not available"); italyDataset=await response.json(); refreshViews(); }
    catch(e) { italyDataset={fixtures:[]}; }
  }
  async function load() {
    try {
      const response = await fetch(DATA_URL + "?v=" + Date.now(), { cache: "no-store" });
      if (!response.ok) throw new Error("file dati non disponibile");
      dataset = await response.json();
      const generated = dataset.generated_at ? new Date(dataset.generated_at) : null;
      const freshness = generated ? Math.round((Date.now() - generated.getTime()) / 3600000) : null;
      statusText.textContent = generated
        ? (freshness <= 1 ? "Dati aggiornati da poco" : "Dati aggiornati " + freshness + " h fa")
        : "Dati in attesa";
      refreshViews();
    } catch (error) {
      statusText.textContent = "Dati non collegati";
      dataset = { fixtures: [] };
      refreshViews();
    }
  }
  picker?.addEventListener("change", refreshViews);
  load();
  loadItaly();
  loadResearch();

  async function loadResearch() {
    const target=document.getElementById("research-cards"), note=document.getElementById("research-updated");
    if(!target||!note)return;
    try {
      const res=await fetch(RESEARCH_URL+"?v="+Date.now(),{cache:"no-store"});
      if(!res.ok)throw new Error("not found");
      const data=await res.json();
      note.textContent="Aggiornato: "+new Date(data.updated_at).toLocaleString("it-IT")+" · "+data.scope;
      for(const m of data.matches){
        const panel=make("article","panel"), head=make("div","panel-head"), title=make("div");
        title.append(make("h2","",m.home+" – "+m.away),make("p","",m.competition+" · "+m.kickoff));
        head.append(title,make("span","pill",m.status_label));panel.append(head);
        const body=make("div","list");body.append(make("div","notice","PRONOSTICO: "+m.pick+" · rischio "+m.risk));
        body.append(make("p","",m.conclusion));
        const grid=make("div","grid");
        for(const x of m.metrics){const c=make("div","metric");c.append(make("div","label",x.label),make("div","value",x.value),make("div","hint",x.note));grid.append(c)}
        body.append(grid,make("h3","","Analisi e statistiche"));
        for(const x of m.analysis)body.append(make("p","","• "+x));
        body.append(make("h3","","Formazioni e indisponibili"),make("p","",m.team_news));
        body.append(make("h3","","Quote Sisal"),make("p","",m.sisal_odds));
        body.append(make("h3","","Fonti"));
        for(const s of m.sources){const p=make("p","fixture-meta",s.name+" · "+s.date+" · ");const a=make("a","","Apri");a.href=s.url;a.target="_blank";a.rel="noopener noreferrer";p.append(a);body.append(p)}
        panel.append(body);target.append(panel);
      }
    } catch(e){note.textContent="Analisi non disponibile."}
  }

})();
