// counterpartyBars.js - Question 3.1: what does each road user collide with? One 100% bar per road user.
// AI acknowledgement: drafted with Claude (Anthropic), Dec 2026. Prompt summary: "100% stacked horizontal
// bars, one per road user, same colours as the cyclist chart, labels inside wide segments, click a bar to
// highlight that road user". The team grouped the counterparties in KNIME and wrote the step text.
import { COLORS, NARROW, CRASH_PARTNERS, PLURAL, SHORT, fmtInt, fmt1 } from "../constants.js";
import { addTooltip, showEmpty, createSvg, setShared } from "../interactions.js";

export const PARTNER_COLORS = {
  "Car or van": COLORS.second,
  "Truck or bus": "#1D3A6B",
  "No collision": COLORS.accent,
  "Fixed object": COLORS.third,
  "Other vehicle, person or animal": COLORS.greyLight,
  "Unknown or unspecified": "url(#hatch)", // a11y: pattern, so "unknown" never reads as a real category
};
const USERS = ["Pedestrian", "Car occupant", "Motorcyclist", "Pedal cyclist"];

export function counterpartyBars(data) {
  return {
    draw(el, width, height) {
      const rows = data.filter((d) => USERS.includes(d.roadUser) && CRASH_PARTNERS.includes(d.partner));
      if (!rows.length) return showEmpty(el, "No crash partner data to show. Check data/counterparty_by_roaduser.csv.");
      const narrow = width < NARROW;
      const m = { top: 16, right: 30, bottom: 40, left: narrow ? 104 : 150 };
      const svg = createSvg(el, {
        width, height, id: "partners",
        title: "What each road user collided with, share of hospitalised cases, 2011 to 2021",
        desc: USERS.map((u) => `${PLURAL[u]}: ${CRASH_PARTNERS.map((p) => `${p} ${rows.find((r) => r.roadUser === u && r.partner === p)?.share ?? 0}%`).join(", ")}`).join(". "),
      });

      const byUser = d3.index(rows, (d) => d.roadUser, (d) => d.partner);
      const series = d3.stack().keys(CRASH_PARTNERS).value(([, parts], key) => parts.get(key)?.share ?? 0)(USERS.map((u) => [u, byUser.get(u)]));
      const x = d3.scaleLinear().domain([0, 100]).range([m.left, width - m.right]);
      const y = d3.scaleBand().domain(USERS).range([m.top, height - m.bottom]).padding(0.28);

      svg.append("g").attr("class", "axis").attr("transform", `translate(0,${height - m.bottom})`)
        .call(d3.axisBottom(x).ticks(narrow ? 4 : 10).tickFormat((d) => `${d}%`));
      svg.append("g").attr("class", "axis axis-names").attr("transform", `translate(${m.left},0)`)
        .call(d3.axisLeft(y).tickSize(0).tickPadding(10).tickFormat((u) => (narrow ? SHORT[u] : PLURAL[u])));

      const groups = svg.append("g").selectAll("g").data(series).join("g").attr("class", "segment-group").attr("data-key", (s) => s.key)
        .attr("fill", (s) => PARTNER_COLORS[s.key]);
      const segs = groups.selectAll("rect").data((s) => s.map((d) => Object.assign(d, { key: s.key }))).join("rect")
        .attr("class", "mark partner-seg").attr("data-group", (d) => d.data[0]).attr("stroke", "#fff").attr("stroke-width", 2)
        .attr("x", (d) => x(d[0])).attr("width", (d) => Math.max(0, x(d[1]) - x(d[0])))
        .attr("y", (d) => y(d.data[0])).attr("height", y.bandwidth())
        .on("click", (event, d) => setShared({ roadUser: d.data[0] }));
      // Keyboard: one stop per segment with a share above zero, so Tab never lands on an invisible bar.
      addTooltip(segs.filter((d) => d[1] - d[0] > 0), (d) => `<strong>${PLURAL[d.data[0]]}: ${d.key}</strong><br>${fmt1(d[1] - d[0])}% of cases<br>${fmtInt(d.data[1].get(d.key).hospitalisations)} people, 2011–2021`);

      // Labels inside segments wide enough to hold them; white on dark fills, dark on light ones (a11y contrast).
      const light = (k) => k === "Fixed object" || k === "Other vehicle, person or animal" || k === "Unknown or unspecified";
      groups.selectAll("text").data((s) => s.map((d) => Object.assign(d, { key: s.key }))).join("text")
        .filter((d) => x(d[1]) - x(d[0]) > (narrow ? 40 : 48))
        .attr("class", "segment-label").attr("data-key", (d) => d.key)
        .attr("x", (d) => (x(d[0]) + x(d[1])) / 2).attr("y", (d) => y(d.data[0]) + y.bandwidth() / 2 + 6).attr("text-anchor", "middle")
        .style("fill", (d) => (light(d.key) ? COLORS.ink : "#fff"))
        .text((d) => `${Math.round(d[1] - d[0])}%`);
    },
    // Two kinds of focus: a step can spotlight one crash partner, and the shared road user is outlined.
    apply(el, state) {
      const f = state.focus;
      d3.select(el).selectAll(".segment-group").classed("dim", (s) => !!f && s.key !== f);
      d3.select(el).selectAll(".partner-seg").classed("is-picked", function () { return this.dataset.group === state.roadUser; });
      d3.select(el).selectAll(".axis-names .tick text").classed("is-picked", (u) => u === state.roadUser);
    },
  };
}
