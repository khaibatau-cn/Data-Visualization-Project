// data.js - loads the 11 CSV files exported by KNIME and turns text into numbers.
// AI acknowledgement: drafted with Claude (Anthropic). Prompt summary: "load every KNIME CSV with d3.csv,
// handle blanks and a missing file". Dec 2026: Claude added the 3 new files and the ABS population
// columns. The team checked each column name against the KNIME writers.

// Blank cells and suppressed "n.p." values become NaN, so charts can drop them on purpose.
const num = (v) => (v === undefined || v === "" || v === "n.p." ? NaN : +v);

// One loader per file: d3.csv reads every value as text, so numeric columns are converted here.
const loaders = {
  hook: () => d3.csv("data/hook_totals.csv", (d) => ({
    year: num(d["Calendar year"]),
    hospitalisations: num(d["Hospitalisations"]),
    baseline: num(d["Baseline_2018_20"]),
    target: num(d["Target"]),
    population: num(d["Population"]), // ABS estimated resident population, 30 June
    rate: num(d["Rate_100k"]),
    hospIndex: num(d["Hosp_index"]),
    popIndex: num(d["Pop_index"]),
  })),
  ageRoadUser: () => d3.csv("data/age_roaduser_by_year.csv", (d) => ({
    year: num(d["Calendar year"]),
    group: d["Road user group"],
    age: d["Age group"],
    hospitalisations: num(d["Hospitalisations"]),
    index: num(d["Index_2011"]),
    population: num(d["Population"]),
    rate: num(d["Rate_100k"]),
  })),
  partners: () => d3.csv("data/counterparty_by_roaduser.csv", (d) => ({
    roadUser: d.road_user,
    partner: d.counterparty,
    hospitalisations: num(d.hospitalisations),
    total: num(d.road_user_total),
    share: num(d.share),
  })),
  remoteRates: () => d3.csv("data/remoteness_roaduser_rates.csv", (d) => ({
    area: d.remoteness,
    roadUser: d.road_user,
    hospitalisations: num(d.hospitalisations),
    personYears: num(d.person_years),
    rate: num(d.rate_100k),
    share: num(d.share),
  })),
  remoteSeverity: () => d3.csv("data/remoteness_severity.csv", (d) => ({
    area: d.remoteness,
    roadUser: d.road_user,
    cases: num(d.cases),
    bedPerCase: num(d.bed_per_case),
    diedPer1000: num(d.died_per_1000),
  })),
  cyclists: () => d3.csv("data/cyclist_counterparty_by_year.csv", (d) => ({
    year: num(d["Calendar year"]),
    group: d["Counterparty group"],
    hospitalisations: num(d["Hospitalisations"]),
    share: num(d["Share_pct"]),
  })),
  roadUsers: () => d3.csv("data/road_user_by_year.csv", (d) => ({
    year: num(d["Calendar year"]),
    group: d["Road user group"],
    hospitalisations: num(d["Hospitalisations"]),
  })),
  // 2019 -> 2020 change per road user group, computed in KNIME (D6) so no derived number is made in JS
  change: () => d3.csv("data/road_user_change_2019_2020.csv", (d) => ({
    group: d["Road user group"],
    from: num(d["Hospitalisations_2019"]),
    to: num(d["Hospitalisations_2020"]),
    change: num(d["Change_pct"]),
  })),
  severity: () => d3.csv("data/roaduser_severity.csv", (d) => ({
    roadUser: d.road_user,
    cases: num(d.cases),
    bedDays: num(d.bed_days),
    died: num(d.died),
    bedPerCase: num(d.bed_per_case),
    diedPer1000: num(d.died_per_1000),
    share: num(d.share_of_cases),
  })),
  remoteness: () => d3.csv("data/remoteness_crash_type.csv", (d) => ({
    area: d.remoteness,
    crashType: d.crash_type,
    cases: num(d.cases),
    share: num(d.share),
  })),
  firstNations: () => d3.csv("data/first_nations_profile.csv", (d) => ({
    indicator: d.indicator,
    firstNations: num(d.first_nations_share),
    nonIndigenous: num(d.non_indigenous_share),
  })),
};

// Rows whose main number is missing are dropped and counted, so a bad export is visible in the console.
const keyColumn = { hook: "hospitalisations", ageRoadUser: "hospitalisations", cyclists: "share", roadUsers: "hospitalisations",
  severity: "cases", change: "change", remoteness: "share", firstNations: "firstNations", partners: "share", remoteRates: "rate",
  remoteSeverity: "cases" };

// Loads every file at once. A file that fails comes back as an empty array, so one bad file
// shows a message on its own chart instead of breaking the whole page.
export async function loadAll() {
  const entries = await Promise.all(Object.entries(loaders).map(async ([name, load]) => {
    try {
      const rows = await load();
      const clean = rows.filter((r) => !Number.isNaN(r[keyColumn[name]]));
      if (clean.length < rows.length) console.warn(`${name}: dropped ${rows.length - clean.length} rows with missing values`);
      return [name, clean];
    } catch (err) {
      console.error(`Could not load ${name}:`, err);
      return [name, []];
    }
  }));
  return Object.fromEntries(entries);
}
