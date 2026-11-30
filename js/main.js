// main.js - loads the data once, mounts every chart, then runs the scroll steps and the controls.
// AI acknowledgement: drafted with Claude (Anthropic). Prompt summary: "scroll steps that change each chart,
// buttons for road user and measure, legends and table views, a pause button for the background".
// The team wrote the step text in index.html and tested each step against the story numbers.
import { loadAll } from "./data.js";
import { COLORS, PLURAL, SEVERITY_ORDER, fmtInt, fmt1 } from "./constants.js";
import { mountChart, renderLegend, renderTable, onShared, setShared, getShared } from "./interactions.js";
import { hookLine } from "./charts/hookLine.js";
import { greyWave } from "./charts/greyWave.js";
import { cyclistStacked, COUNTERPARTY_COLORS } from "./charts/cyclistStacked.js";
import { changeBars } from "./charts/changeBars.js";
import { severityScatter, SEVERITY_SYMBOLS } from "./charts/severityScatter.js";
import { remotenessBars, CRASH_COLORS } from "./charts/remotenessBars.js";
import { firstNationsBars } from "./charts/firstNationsBars.js";

const data = await loadAll();
const start = getShared();

// ---- Mount one chart per scene ----
const charts = {
  hook: mountChart("#chart-hook", hookLine(data.hook), { show: 1 }),
  wave: mountChart("#chart-wave", greyWave(data.ageRoadUser), { roadUser: start.roadUser, measure: "index" }),
  cyclists: mountChart("#chart-cyclists", cyclistStacked(data.cyclists)),
  change: mountChart("#chart-change", changeBars(data.roadUsers), { roadUser: start.roadUser }),
  severity: mountChart("#chart-severity", severityScatter(data.severity), { roadUser: "Pedestrian", measure: "bed" }),
  remote: mountChart("#chart-remote", remotenessBars(data.remoteness)),
  fn: mountChart("#chart-fn", firstNationsBars(data.firstNations)),
};

// ---- "Meet the people" cards: latest year from road_user_by_year.csv ----
const latest = d3.max(data.roadUsers, (d) => d.year);
d3.selectAll("[data-ru-2021]").text(function () {
  const row = data.roadUsers.find((d) => d.year === latest && d.group === this.getAttribute("data-ru-2021"));
  return row ? fmtInt(row.hospitalisations) : "n/a";
});

// ---- Legends (a11y: every colour, pattern and shape is named in text) ----
renderLegend("#legend-hook", [
  { label: "People hospitalised", color: COLORS.accent, kind: "dot-line" },
  { label: "2018–20 average", color: "#85808A", kind: "dash", width: 2 },
  { label: "2030 target (30% fewer)", color: COLORS.ink, kind: "dash", width: 2 },
  { label: "Data break or event", color: "#B3ADB8", kind: "dash", width: 1.5 },
]);
renderLegend("#legend-wave", [
  { label: "Aged 75+", color: COLORS.accent, kind: "dot-line", symbol: d3.symbolCircle },
  { label: "Aged 65–74", color: COLORS.second, kind: "dot-line", symbol: d3.symbolSquare },
  { label: "Other ages (named at line end)", color: COLORS.greyLight, kind: "line", width: 2 },
]);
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
renderLegend("#legend-remote", Object.entries(CRASH_COLORS).map(([label, color]) => ({ label, color, kind: "square" })));
renderLegend("#legend-fn", [
  { label: "First Nations patients", color: COLORS.accent, kind: "square" },
  { label: "Non-Indigenous patients", color: COLORS.grey, kind: "hatch" },
]);

// ---- Table views: the same KNIME numbers as text ----
renderTable("#table-hook", [
  { key: "year", label: "Year" }, { key: "hospitalisations", label: "People hospitalised", format: fmtInt },
  { key: "baseline", label: "2018–20 average", format: fmtInt }, { key: "target", label: "2030 target", format: fmtInt },
], data.hook);
renderTable("#table-cyclists", [
  { key: "year", label: "Year" }, { key: "group", label: "Hit or involved" },
  { key: "hospitalisations", label: "Cyclists hospitalised", format: fmtInt }, { key: "share", label: "Share %", format: fmt1 },
], data.cyclists);
renderTable("#table-change", [
  { key: "group", label: "Road user", format: (g) => PLURAL[g] }, { key: "y2019", label: "2019", format: fmtInt }, { key: "y2020", label: "2020", format: fmtInt },
], d3.groups(data.roadUsers, (d) => d.group).map(([group, rows]) => ({
  group, y2019: rows.find((r) => r.year === 2019)?.hospitalisations, y2020: rows.find((r) => r.year === 2020)?.hospitalisations,
})));
renderTable("#table-severity", [
  { key: "roadUser", label: "Road user" }, { key: "cases", label: "Cases", format: fmtInt }, { key: "share", label: "Share of cases %", format: fmt1 },
  { key: "bedPerCase", label: "Days per case", format: fmt1 }, { key: "diedPer1000", label: "Died per 1,000", format: fmt1 },
], data.severity);
renderTable("#table-remote", [
  { key: "area", label: "Lives in" }, { key: "crashType", label: "Crash type" },
  { key: "cases", label: "Cases", format: fmtInt }, { key: "share", label: "Share %", format: fmt1 },
], data.remoteness);
renderTable("#table-fn", [
  { key: "indicator", label: "Share of patients who are…" },
  { key: "firstNations", label: "First Nations %", format: fmt1 }, { key: "nonIndigenous", label: "Non-Indigenous %", format: fmt1 },
], data.firstNations);

// Scene 2's table follows the selected road user, so it always matches the chart.
function updateWaveTable() {
  const { roadUser } = charts.wave.state;
  d3.select("#table-wave-caption").text(`Showing ${PLURAL[roadUser].toLowerCase()}`);
  renderTable("#table-wave", [
    { key: "year", label: "Year" }, { key: "age", label: "Age group" },
    { key: "hospitalisations", label: "People", format: fmtInt }, { key: "index", label: "Index (2011 = 100)" },
  ], data.ageRoadUser.filter((d) => d.group === roadUser && (d.age === "65-74" || d.age === "75+")));
}

// ---- Controls: Scene 2 road user + measure, Scene 4 measure ----
function syncControls() {
  const wave = charts.wave.state;
  d3.selectAll("[data-road-user]").attr("aria-pressed", function () { return this.dataset.roadUser === wave.roadUser; });
  d3.selectAll("[data-wave-measure]").attr("aria-pressed", function () { return this.dataset.waveMeasure === wave.measure; });
  d3.selectAll("[data-severity-measure]").attr("aria-pressed", function () { return this.dataset.severityMeasure === charts.severity.state.measure; });
  d3.selectAll(".highlight-chip").text(`Highlighted: ${PLURAL[getShared().roadUser]}`);
  updateWaveTable();
}
d3.selectAll("[data-road-user]").on("click", function () { setShared({ roadUser: this.dataset.roadUser }); });
d3.selectAll("[data-wave-measure]").on("click", function () { charts.wave.set({ measure: this.dataset.waveMeasure }); syncControls(); });
d3.selectAll("[data-severity-measure]").on("click", function () { charts.severity.set({ measure: this.dataset.severityMeasure }); syncControls(); });

// Linked highlight: one road user choice updates Scenes 2, 3 and 4 together.
onShared(({ roadUser }) => {
  if (roadUser !== "Other") charts.wave.set({ roadUser });
  charts.change.set({ roadUser });
  charts.severity.set({ roadUser });
  syncControls();
});
setShared({ roadUser: start.roadUser });
syncControls();

// ---- Scroll steps: when a step reaches the middle of the screen, its state is sent to its chart ----
const steps = document.querySelectorAll(".step");
const stepObserver = new IntersectionObserver((entries) => {
  entries.filter((e) => e.isIntersecting).forEach(({ target }) => {
    target.parentElement.querySelectorAll(".step").forEach((s) => s.classList.toggle("is-active", s === target));
    const state = JSON.parse(target.dataset.state || "{}");
    const { roadUser, ...rest } = state;
    charts[target.dataset.chart]?.set(rest);
    if (roadUser) setShared({ roadUser });
    syncControls();
  });
}, {
  // Desktop: a step fires at the middle of the screen. Phones: lower down, as the card enters under the chart.
  rootMargin: matchMedia("(max-width: 900px)").matches ? "-72% 0px -24% 0px" : "-48% 0px -48% 0px",
});
steps.forEach((s) => stepObserver.observe(s));

// ---- Navigation: progress bar and the current scene in the top bar ----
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
