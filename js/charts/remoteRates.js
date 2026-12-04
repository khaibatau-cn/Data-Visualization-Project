// remoteRates.js - Question 5.1: are people outside the cities more likely to end up in hospital?
// Grouped bars by road user and remoteness, as a rate per 100,000 residents or as a share of each area's cases.
// AI acknowledgement: drafted with Claude (Anthropic), Dec 2026. Prompt summary: "grouped horizontal bars,
// three areas per road user, switch rate <-> share to show why shares can mislead". The team joined the
// ABS remoteness population in KNIME and wrote the step text.
import { NARROW, REMOTENESS, AREA_STYLE, PLURAL, SHORT, fmtInt, fmt1 } from "../constants.js";
import { addTooltip, showEmpty, createSvg, setShared } from "../interactions.js";

const MEASURES = {
  rate: { key: "rate", axis: "Hospitalised per 100,000 residents per year", short: "Per 100,000 residents a year", fmt: fmt1 },
  share: { key: "share", axis: "Share of the area's road crash patients (%)", short: "Share of patients (%)", fmt: (v) => `${fmt1(v)}%` },
};

export function remoteRates(data) {
  return {
    redrawOn: ["measure"],
    draw(el, width, height, state) {
      const ms = MEASURES[state.measure ?? "rate"];
      // "All road users" is always 100% of its area, so it only appears in the rate view.
      const users = (state.measure === "share" ? [] : ["All road users"]).concat(["Car occupant", "Motorcyclist", "Pedal cyclist", "Pedestrian"]);
      const rows = data.filter((d) => users.includes(d.roadUser) && REMOTENESS.includes(d.area) && !Number.isNaN(d[ms.key]));
      if (!rows.length) return showEmpty(el, "No remoteness rates to show. Check data/remoteness_roaduser_rates.csv.");
      const narrow = width < NARROW;
      const m = { top: 36, right: narrow ? 64 : 120, bottom: 44, left: narrow ? 100 : 140 };
      const name = (u) => (u === "All road users" ? "All road users" : PLURAL[u]);
      const svg = createSvg(el, {
        width, height, id: "remoterates",
        title: `${ms.axis}, by road user and where the patient lives, 2017 to 2021`,
        desc: users.map((u) => `${name(u)}: ${REMOTENESS.map((a) => `${a} ${ms.fmt(rows.find((r) => r.roadUser === u && r.area === a)[ms.key])}`).join(", ")}`).join(". "),
      });

      // Bars start at zero, so "1.5 times the rate" looks 1.5 times as long.
      const x = d3.scaleLinear().domain([0, d3.max(rows, (d) => d[ms.key])]).nice().range([m.left, width - m.right]);
      const y0 = d3.scaleBand().domain(users).range([m.top, height - m.bottom]).paddingInner(0.18);
      const y1 = d3.scaleBand().domain(REMOTENESS).range([0, y0.bandwidth()]).padding(0.04);
      svg.append("g").attr("class", "grid").attr("transform", `translate(0,${height - m.bottom})`)
        .call(d3.axisBottom(x).ticks(narrow ? 4 : 6).tickSize(-(height - m.top - m.bottom)).tickFormat(""));
      svg.append("g").attr("class", "axis").attr("transform", `translate(0,${height - m.bottom})`)
        .call(d3.axisBottom(x).ticks(narrow ? 4 : 6).tickFormat(state.measure === "share" ? (d) => `${d}%` : d3.format("~g")));
      svg.append("g").attr("class", "axis axis-names").attr("transform", `translate(${m.left},0)`)
        .call(d3.axisLeft(y0).tickSize(0).tickPadding(10).tickFormat((u) => (narrow ? SHORT[u] : name(u))));
      svg.append("text").attr("class", "axis-title").attr("x", m.left).attr("y", m.top - 14).text(narrow ? ms.short : ms.axis);

      const group = svg.append("g").selectAll("g").data(users).join("g").attr("class", "rate-group").attr("data-group", (u) => u)
        .attr("transform", (u) => `translate(0,${y0(u)})`);
      const bars = group.selectAll("rect").data((u) => rows.filter((r) => r.roadUser === u)).join("rect")
        .attr("class", "mark").attr("rx", 3).attr("x", x(0)).attr("y", (d) => y1(d.area)).attr("height", y1.bandwidth())
        .attr("width", (d) => x(d[ms.key]) - x(0)).attr("fill", (d) => AREA_STYLE[d.area].color)
        .on("click", (event, d) => { if (d.roadUser !== "All road users") setShared({ roadUser: d.roadUser }); });
      addTooltip(bars, (d) => `<strong>${name(d.roadUser)}, ${d.area}</strong><br>${fmt1(d.rate)} per 100,000 residents per year<br>${fmt1(d.share)}% of the area's patients<br>${fmtInt(d.hospitalisations)} people, 2017–2021`);

      // a11y: each bar is named in text (area and value), so colour is never the only key.
      group.selectAll("text").data((u) => rows.filter((r) => r.roadUser === u)).join("text")
        .attr("class", "label bar-value").attr("x", (d) => x(d[ms.key]) + 6).attr("y", (d) => y1(d.area) + y1.bandwidth() / 2 + 5)
        .text((d) => (narrow || y1.bandwidth() < 18 ? ms.fmt(d[ms.key]) : `${AREA_STYLE[d.area].short} ${ms.fmt(d[ms.key])}`));
    },
    apply(el, state) {
      d3.select(el).selectAll(".rate-group").classed("dim", function () {
        return !!state.spotlight && this.dataset.group !== state.roadUser && this.dataset.group !== "All road users";
      });
      d3.select(el).selectAll(".rate-group").select(".bar-value").classed("label-strong", false);
      d3.select(el).selectAll(".rate-group").filter(function () { return this.dataset.group === state.roadUser; })
        .selectAll(".bar-value").classed("label-strong", true);
    },
  };
}
