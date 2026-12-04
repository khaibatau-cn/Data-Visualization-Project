// main.js - loads the data once, mounts every chart, then runs the scroll steps, question tabs and controls.
// AI acknowledgement: drafted with Claude (Anthropic). Prompt summary: "scroll steps that change each chart,
// buttons for road user and measure, legends and table views, a pause button for the background".
// Dec 2026: Claude added the chapter structure (question tabs that switch between sub-charts), the new charts
// and the hero counter. The team wrote the step text in index.html and tested each step against the CSVs.
import { loadAll } from "./data.js";
import { COLORS, PLURAL, SEVERITY_ORDER, AREA_STYLE, REMOTENESS, ROAD_DEATHS_2021, fmtInt, fmt1, fmtChange } from "./constants.js";
import { mountChart, renderLegend, renderTable, onShared, setShared, getShared } from "./interactions.js";
import { heroUnits } from "./charts/heroUnits.js";
import { hookLine } from "./charts/hookLine.js";
import { rateLine } from "./charts/rateLine.js";
import { roadUserMultiples } from "./charts/roadUserMultiples.js";
import { greyWave } from "./charts/greyWave.js";
import { rateDumbbell } from "./charts/rateDumbbell.js";
import { counterpartyBars, PARTNER_COLORS } from "./charts/counterpartyBars.js";
import { cyclistStacked, COUNTERPARTY_COLORS } from "./charts/cyclistStacked.js";
import { changeBars } from "./charts/changeBars.js";
import { severityScatter, SEVERITY_SYMBOLS } from "./charts/severityScatter.js";
import { severityDots } from "./charts/severityDots.js";
import { remoteRates } from "./charts/remoteRates.js";
import { remotenessBars, CRASH_COLORS } from "./charts/remotenessBars.js";
import { firstNationsBars } from "./charts/firstNationsBars.js";

const data = await loadAll();
const start = getShared();
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---- Mount one chart per question; the key matches data-chart on the scroll steps ----
const charts = {
  units: mountChart("#chart-units", heroUnits(data.hook)),
  hook: mountChart("#chart-hook", hookLine(data.hook), { show: 1 }),
  rate: mountChart("#chart-rate", rateLine(data.hook), { view: "index" }),
  multiples: mountChart("#chart-multiples", roadUserMultiples(data.roadUsers), { roadUser: start.roadUser }),
  wave: mountChart("#chart-wave", greyWave(data.ageRoadUser), { roadUser: start.roadUser, measure: "index" }),
  dumbbell: mountChart("#chart-dumbbell", rateDumbbell(data.ageRoadUser), { roadUser: start.roadUser }),
  partners: mountChart("#chart-partners", counterpartyBars(data.partners), { roadUser: start.roadUser }),
  cyclists: mountChart("#chart-cyclists", cyclistStacked(data.cyclists)),
  change: mountChart("#chart-change", changeBars(data.change), { roadUser: start.roadUser }),
  severity: mountChart("#chart-severity", severityScatter(data.severity), { roadUser: "Pedestrian", measure: "bed" }),
  sevdots: mountChart("#chart-sevdots", severityDots(data.remoteSeverity), { roadUser: start.roadUser, measure: "bed" }),
  remoterates: mountChart("#chart-remoterates", remoteRates(data.remoteRates), { roadUser: start.roadUser, measure: "rate" }),
  remote: mountChart("#chart-remote", remotenessBars(data.remoteness)),
  fn: mountChart("#chart-fn", firstNationsBars(data.firstNations)),
};
d3.select("#units-n").text(data.hook.length ? Math.round(data.hook.at(-1).hospitalisations / ROAD_DEATHS_2021) : "35");

// ---- Hero numbers count up once (skipped when the reader asks for reduced motion) ----
if (!reduceMotion) {
  d3.selectAll("[data-count]").each(function () {
    const end = +this.dataset.count;
    d3.select(this).transition().duration(1600).ease(d3.easeCubicOut)
      .textTween(() => (t) => fmtInt(Math.round(end * t)));
  });
}

// ---- Legends (a11y: every colour, pattern and shape is named in text) ----
const areaLegend = (kind) => REMOTENESS.map((a) => ({ label: a, color: AREA_STYLE[a].color, kind, symbol: AREA_STYLE[a].symbol }));
renderLegend("#legend-hook", [
  { label: "People hospitalised", color: COLORS.accent, kind: "dot-line" },
  { label: "2018–20 average", color: "#85808A", kind: "dash", width: 2 },
  { label: "2030 target (30% fewer)", color: COLORS.ink, kind: "dash", width: 2 },
  { label: "Data break or event", color: "#B3ADB8", kind: "dash", width: 1.5 },
]);
// Question 1.2's legend follows its view: two growth lines, or one rate line.
const rateLegend = (view) => renderLegend("#legend-rate", view === "rate"
  ? [{ label: "People hospitalised per 100,000 Australians", color: COLORS.accent, kind: "dot-line", symbol: d3.symbolCircle }]
  : [{ label: "People hospitalised", color: COLORS.accent, kind: "dot-line", symbol: d3.symbolCircle },
    { label: "Australian population", color: COLORS.second, kind: "dot-line", symbol: d3.symbolSquare }]);
renderLegend("#legend-multiples", [
  { label: "Highlighted road user", color: COLORS.accent, kind: "line" },
  { label: "Other road users", color: COLORS.grey, kind: "line" },
]);
renderLegend("#legend-wave", [
  { label: "Aged 75+", color: COLORS.accent, kind: "dot-line", symbol: d3.symbolCircle },
  { label: "Aged 65–74", color: COLORS.second, kind: "dot-line", symbol: d3.symbolSquare },
  { label: "Other ages (named at line end)", color: COLORS.greyLight, kind: "line", width: 2 },
]);
renderLegend("#legend-dumbbell", [
  { label: "2011 (hollow)", color: COLORS.grey, kind: "symbol", symbol: d3.symbolCircle },
  { label: "2021, risk rose", color: COLORS.accent, kind: "symbol", symbol: d3.symbolCircle },
  { label: "2021, risk fell", color: COLORS.second, kind: "symbol", symbol: d3.symbolCircle },
]);
renderLegend("#legend-partners", Object.entries(PARTNER_COLORS).map(([label, color]) => ({ label, color, kind: color.startsWith("url") ? "hatch" : "square" })));
renderLegend("#legend-cyclists", Object.entries(COUNTERPARTY_COLORS).map(([label, color]) => ({
  label: label === "Other or unspecified" ? "Unknown or unspecified" : label === "Other" ? "Other vehicle" : label,
  color, kind: color.startsWith("url") ? "hatch" : "square",
})));
renderLegend("#legend-change", [
  { label: "Highlighted road user", color: COLORS.accent, kind: "square" },
  { label: "Other road users", color: COLORS.greyLight, kind: "square" },
]);
renderLegend("#legend-severity", SEVERITY_ORDER.map((u) => ({ label: u, color: COLORS.grey, kind: "symbol", symbol: SEVERITY_SYMBOLS[u] }))
  .concat({ label: "Pink = highlighted", color: COLORS.accent, kind: "square" }));
renderLegend("#legend-sevdots", areaLegend("symbol"));
renderLegend("#legend-remoterates", areaLegend("square"));
renderLegend("#legend-remote", Object.entries(CRASH_COLORS).map(([label, color]) => ({ label, color, kind: "square" })));
renderLegend("#legend-fn", [
  { label: "First Nations patients", color: COLORS.accent, kind: "square" },
  { label: "Non-Indigenous patients", color: COLORS.grey, kind: "hatch" },
]);
// The hollow 2011 marker in the dumbbell legend
d3.select("#legend-dumbbell li:first-child path").attr("fill", "#fff").attr("stroke", COLORS.grey).attr("stroke-width", 2.5);

// ---- Table views: the same KNIME numbers as text ----
renderTable("#table-hook", [
  { key: "year", label: "Year" }, { key: "hospitalisations", label: "People hospitalised", format: fmtInt },
  { key: "population", label: "Population (ABS)", format: fmtInt }, { key: "rate", label: "Per 100,000", format: fmt1 },
  { key: "target", label: "2030 target", format: fmtInt },
], data.hook);
renderTable("#table-roadusers", [
  { key: "year", label: "Year" }, { key: "group", label: "Road user", format: (g) => PLURAL[g] },
  { key: "hospitalisations", label: "People hospitalised", format: fmtInt },
], data.roadUsers);
renderTable("#table-partners", [
  { key: "roadUser", label: "Road user", format: (g) => PLURAL[g] }, { key: "partner", label: "Collided with" },
  { key: "hospitalisations", label: "People", format: fmtInt }, { key: "share", label: "Share %", format: fmt1 },
], data.partners);
renderTable("#table-cyclists", [
  { key: "year", label: "Year" }, { key: "group", label: "Hit or involved" },
  { key: "hospitalisations", label: "Cyclists hospitalised", format: fmtInt }, { key: "share", label: "Share %", format: fmt1 },
], data.cyclists);
renderTable("#table-change", [
  { key: "group", label: "Road user", format: (g) => PLURAL[g] }, { key: "from", label: "2019", format: fmtInt }, { key: "to", label: "2020", format: fmtInt },
  { key: "change", label: "Change %", format: fmtChange },
], data.change);
renderTable("#table-severity", [
  { key: "roadUser", label: "Road user" }, { key: "cases", label: "Cases", format: fmtInt }, { key: "share", label: "Share of cases %", format: fmt1 },
  { key: "bedPerCase", label: "Days per case", format: fmt1 }, { key: "diedPer1000", label: "Died per 1,000", format: fmt1 },
], data.severity);
renderTable("#table-sevdots", [
  { key: "roadUser", label: "Road user", format: (g) => PLURAL[g] }, { key: "area", label: "Lives in" }, { key: "cases", label: "Cases", format: fmtInt },
  { key: "bedPerCase", label: "Days per case", format: fmt1 }, { key: "diedPer1000", label: "Died per 1,000", format: fmt1 },
], data.remoteSeverity);
renderTable("#table-remoterates", [
  { key: "area", label: "Lives in" }, { key: "roadUser", label: "Road user", format: (g) => PLURAL[g] ?? g },
  { key: "hospitalisations", label: "People, 2017–21", format: fmtInt }, { key: "rate", label: "Per 100,000 a year", format: fmt1 },
  { key: "share", label: "Share %", format: fmt1 },
], data.remoteRates);
renderTable("#table-remote", [
  { key: "area", label: "Lives in" }, { key: "crashType", label: "Crash type" },
  { key: "cases", label: "Cases", format: fmtInt }, { key: "share", label: "Share %", format: fmt1 },
], data.remoteness);
renderTable("#table-fn", [
  { key: "indicator", label: "Share of patients who are…" },
  { key: "firstNations", label: "First Nations %", format: fmt1 }, { key: "nonIndigenous", label: "Non-Indigenous %", format: fmt1 },
], data.firstNations);

// Chapter 2's table follows the selected road user, so it always matches the charts.
function updateWaveTable() {
  const { roadUser } = charts.wave.state;
  d3.select("#table-wave-caption").text(`Showing ${PLURAL[roadUser].toLowerCase()}, two oldest age groups`);
  renderTable("#table-wave", [
    { key: "year", label: "Year" }, { key: "age", label: "Age group" }, { key: "hospitalisations", label: "People", format: fmtInt },
    { key: "index", label: "Index (2011 = 100)" }, { key: "rate", label: "Per 100,000 of that age", format: fmt1 },
  ], data.ageRoadUser.filter((d) => d.group === roadUser && (d.age === "65-74" || d.age === "75+")));
}

// ---- Controls: each button group sets one key on one chart ----
const MEASURE_LABEL = { index: "Index", count: "Count", rate: "Rate per 100,000", share: "Share %" };
const measureButtons = [
  { attr: "rateView", chart: "rate", key: "view" },
  { attr: "waveMeasure", chart: "wave", key: "measure", chip: "#wave-chip" },
  { attr: "severityMeasure", chart: "severity", key: "measure" },
  { attr: "sevdotsMeasure", chart: "sevdots", key: "measure" },
  { attr: "remoteMeasure", chart: "remoterates", key: "measure", chip: "#remoterates-chip" },
];
const kebab = (s) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
function syncControls() {
  const { roadUser } = getShared();
  // a11y: aria-pressed tells screen readers which option is on; CSS adds a tick so it isn't shown by colour alone.
  d3.selectAll("[data-road-user]").attr("aria-pressed", function () { return this.dataset.roadUser === roadUser; });
  measureButtons.forEach(({ attr, chart, key, chip }) => {
    const value = charts[chart].state[key];
    d3.selectAll(`[data-${kebab(attr)}]`).attr("aria-pressed", function () { return this.dataset[attr] === value; });
    if (chip) d3.select(chip).text(MEASURE_LABEL[value]);
  });
  d3.selectAll(".highlight-chip").text(`Highlighted: ${PLURAL[roadUser]}`);
  rateLegend(charts.rate.state.view);
  updateWaveTable();
}
measureButtons.forEach(({ attr, chart, key }) => {
  d3.selectAll(`[data-${kebab(attr)}]`).on("click", function () { charts[chart].set({ [key]: this.dataset[attr] }); syncControls(); });
});
d3.selectAll("[data-road-user]").on("click", function () { setShared({ roadUser: this.dataset.roadUser }); });

// Linked highlight: one road user choice updates every chart that shows road users.
onShared(({ roadUser }) => {
  ["multiples", "partners", "change", "severity", "sevdots", "remoterates"].forEach((k) => charts[k].set({ roadUser }));
  if (roadUser !== "Other") { charts.wave.set({ roadUser }); charts.dumbbell.set({ roadUser }); }
  syncControls();
});
setShared({ roadUser: start.roadUser });
syncControls();

// ---- Question tabs: each chapter's figure holds one panel per smaller question ----
function showPanel(figure, q) {
  figure.querySelectorAll(".panel").forEach((p) => { p.hidden = p.dataset.q !== q; });
  figure.querySelectorAll("[role=tab]").forEach((t) => {
    const on = t.dataset.q === q;
    t.setAttribute("aria-selected", on);
    t.tabIndex = on ? 0 : -1; // a11y: roving tabindex, one Tab stop per tab list
  });
}
document.querySelectorAll(".sticky-figure").forEach((figure) => {
  const tabs = [...figure.querySelectorAll("[role=tab]")];
  if (!tabs.length) return;
  showPanel(figure, tabs[0].dataset.q);
  const steps = figure.closest(".scrolly").querySelectorAll(".step");
  // Clicking a tab opens its chart and scrolls the text to the start of that question, so they stay in sync.
  const open = (tab) => {
    showPanel(figure, tab.dataset.q);
    const first = [...steps].find((s) => s.dataset.q === tab.dataset.q);
    first?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => open(tab));
    // a11y: arrow keys move between tabs (WAI-ARIA tabs pattern)
    tab.addEventListener("keydown", (e) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const next = tabs[(i + step + tabs.length) % tabs.length];
      next.focus();
      open(next);
    });
  });
});

// ---- Scroll steps: when a step reaches the middle of the screen, it opens its panel and sets its chart ----
const stepObserver = new IntersectionObserver((entries) => {
  entries.filter((e) => e.isIntersecting).forEach(({ target }) => {
    target.parentElement.querySelectorAll(".step").forEach((s) => s.classList.toggle("is-active", s === target));
    const figure = target.closest(".scrolly").querySelector(".sticky-figure");
    if (target.dataset.q) showPanel(figure, target.dataset.q);
    const { roadUser, ...rest } = JSON.parse(target.dataset.state || "{}");
    charts[target.dataset.chart]?.set(rest);
    if (roadUser) setShared({ roadUser });
    syncControls();
  });
}, {
  // Desktop: a step fires at the middle of the screen. Phones: lower down, as the card enters under the chart.
  rootMargin: matchMedia("(max-width: 900px)").matches ? "-72% 0px -24% 0px" : "-48% 0px -48% 0px",
});
document.querySelectorAll(".step").forEach((s) => stepObserver.observe(s));

// ---- Navigation: progress bar and the current chapter in the top bar ----
const bar = document.querySelector(".progress span");
const onScroll = () => {
  const max = document.documentElement.scrollHeight - innerHeight;
  bar.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
};
addEventListener("scroll", onScroll, { passive: true });
onScroll();
const navObserver = new IntersectionObserver((entries) => {
  entries.filter((e) => e.isIntersecting).forEach(({ target }) => {
    d3.selectAll(".site-nav a").attr("aria-current", function () { return this.hash === `#${target.id}` ? "true" : null; });
  });
}, { rootMargin: "-40% 0px -55% 0px" });
document.querySelectorAll("[data-nav-section]").forEach((s) => navObserver.observe(s));

// ---- a11y: the moving background can be paused (and is already still if the OS asks for reduced motion) ----
const pause = document.querySelector("#pause-waves");
const setPaused = (on) => {
  document.body.classList.toggle("waves-paused", on);
  pause.setAttribute("aria-pressed", on);
  pause.textContent = on ? "Play background" : "Pause background";
  try { localStorage.setItem("waves-paused", on ? "1" : "0"); } catch { /* storage blocked: keep the default */ }
};
let saved = false;
try { saved = localStorage.getItem("waves-paused") === "1"; } catch { /* ignore */ }
setPaused(saved);
pause.addEventListener("click", () => setPaused(!document.body.classList.contains("waves-paused")));
