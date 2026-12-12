(() => {
  const DATA_URL = "./data/fixtures.json";
  const ITALY_URL = "./data/italy-fixtures.json";
  const RESEARCH_URL = "./data/manual-analysis.json";
  const picker = document.getElementById("date-picker");
  const homePanel = document.querySelector("#home .panel");
  const matchesPanel = document.querySelector("#matches .panel");
  const statusText = document.querySelector(".status span");
  const countMetrics = [...document.querySelectorAll("#home .metric .value")];
  const homeTarget = document.getElementById("home-fixtures");
  const matchesTarget = document.getElementById("matches-fixtures");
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
    if (countMetrics[0]) countMetrics[0].textContent = String([...(dataset?.fixtures || []), ...(italyDataset?.fixtures || [])].filter(f => f.date?.slice(0, 10) === day).length);
    if (countMetrics[1]) countMetrics[1].textContent = String((research?.matches || []).filter(m => !m.date || m.date === day).length);
    if (countMetrics[2]) countMetrics[2].textContent = "Da verificare";
    if (countMetrics[3]) countMetrics[3].textContent = String((research?.matches || []).filter(m => (!m.date || m.date === day) && m.pick && !/non formulato|nessun pronostico/i.test(m.pick)).length);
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
  picker?.addEventListener("change", loadResearch);
  load();
  loadItaly();
  loadResearch();

  async function loadResearch() {
    const target=document.getElementById("research-cards"), note=document.getElementById("research-updated");
    if(!target||!note)return;
    const containers = {
      home: document.getElementById("home-research-preview"),
      matches: document.getElementById("matches-analysis"),
      tips: document.getElementById("tips-cards"),
      analysis: document.getElementById("analysis-cards")
    };
    try {
      const res=await fetch(RESEARCH_URL+"?v="+Date.now(),{cache:"no-store"});
      if(!res.ok)throw new Error("Analisi non disponibile ("+res.status+")");
      const data=await res.json();
      research=data;
      refreshViews();
      const updated=new Date(data.updated_at);
      note.textContent="Aggiornato: "+updated.toLocaleString("it-IT")+" · "+data.scope+" · "+(data.source_policy ? "Diretta.it: calendario e schede consultabili · Opta: statistiche pubbliche Serie A quando verificabili · Serie B: fonti specifiche · quote solo Sisal verificate." : "dati da fonti consultate");
      for(const node of Object.values(containers)) if(node) node.replaceChildren();
      target.replaceChildren();
      const selectedDate=picker?.value || new Date().toISOString().slice(0,10);
      const all=(data.matches||[]).filter(m=>!m.date||m.date===selectedDate);
      const detailed=(data.matches||[]);
      const card=(m,compact=false)=>{
        const panel=make("article","research-card");
        const h=make("h3","",m.home+" – "+m.away); panel.append(h);
        panel.append(make("div","meta",(m.competition||"")+(m.kickoff?" · "+m.kickoff:"")+" · "+(m.status_label||"PRE-MATCH")));
        panel.append(make("div","pick","PRONOSTICO: "+(m.pick||"Non formulato")+" · rischio "+(m.risk||"non stimato")));
        if(m.conclusion)panel.append(make("p","",m.conclusion));
        if(!compact){
          if(m.metrics?.length){
            const grid=make("div","research-metrics");
            for(const x of m.metrics){const c=make("div","research-metric");c.append(make("small","",x.label),make("b","",x.value),make("small","",x.note||""));grid.append(c)}
            panel.append(grid);
          }
          if(m.analysis?.length){panel.append(make("h4","","Statistiche e lettura"));for(const x of m.analysis)panel.append(make("p","","• "+x))}
          if(m.team_news){panel.append(make("h4","","Formazioni e indisponibili"),make("p","",m.team_news))}
          if(m.sisal_odds){panel.append(make("h4","","Quote Sisal"),make("p","",m.sisal_odds))}
          if(m.sources?.length){panel.append(make("h4","","Fonti consultate"));for(const s of m.sources){const p=make("p","meta",s.name+" · "+(s.date||""));const a=make("a","","Apri fonte");a.href=s.url;a.target="_blank";a.rel="noopener noreferrer";p.append(" · ",a);panel.append(p)}}
        }
        return panel;
      };
      for(const m of detailed) target.append(card(m,false));
      if(containers.home){
        if(all.length) all.slice(0,4).forEach(m=>containers.home.append(card(m,true)));
        else containers.home.append(make("p","","Nessuna analisi pubblicata per questa data."));
      }
      if(containers.matches){
        if(all.length) all.forEach(m=>containers.matches.append(card(m,true)));
        else containers.matches.append(make("p","","Nessuna analisi disponibile per la data selezionata."));
      }
      if(containers.tips){
        const picks=all.filter(m=>m.pick && !/non formulato|nessun pronostico/i.test(m.pick));
        if(picks.length)picks.forEach(m=>containers.tips.append(card(m,false)));
        else containers.tips.append(make("div","notice","Nessun pronostico validato per la data selezionata. Non forziamo selezioni senza dati sufficienti."));
      }
      if(containers.analysis){
        if(all.length) all.forEach(m=>containers.analysis.append(card(m,false)));
        else containers.analysis.append(make("div","notice","Non ci sono analisi per la data selezionata."));
      }
    } catch(e){
      note.textContent="Analisi non disponibile: "+e.message;
      for(const node of Object.values(containers)) if(node) node.textContent="Non è stato possibile caricare le analisi. Riprova aggiornando la pagina.";
    }
  }

})();
