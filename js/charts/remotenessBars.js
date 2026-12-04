// remotenessBars.js - Scene 5a: how car occupants were hurt, by where they live (100% stacked bars).
// AI acknowledgement: drafted with Claude (Anthropic). Prompt summary: "one 100% bar per remoteness area,
// labels inside the segments, highlight a crash type per step". The team defined the crash types in KNIME.
import { COLORS, MARGIN, NARROW, CRASH_TYPES, REMOTENESS, fmtInt, fmt1 } from "../constants.js";
import { addTooltip, showEmpty, createSvg } from "../interactions.js";

export const CRASH_COLORS = {
  "Hit another car or van": COLORS.second,
  "No collision (rollover, run-off)": COLORS.accent,
  "Hit a fixed object": COLORS.third,
  Other: COLORS.greyLight,
};

export function remotenessBars(data) {
  return {
    draw(el, width, height) {
      const rows = data.filter((d) => REMOTENESS.includes(d.area) && CRASH_TYPES.includes(d.crashType));
      if (!rows.length) return showEmpty(el, "No remoteness data to show. Check data/remoteness_crash_type.csv.");
      const narrow = width < NARROW;
      const left = narrow ? 92 : 128;
      const svg = createSvg(el, {
        width, height, id: "remote",
        title: "How car drivers and passengers were hurt, by remoteness of where they live, 2011 to 2021",
        desc: REMOTENESS.map((a) => `${a}: ${CRASH_TYPES.map((t) => `${t} ${rows.find((r) => r.area === a && r.crashType === t)?.share ?? 0}%`).join(", ")}`).join(". "),
      });

      const byArea = d3.index(rows, (d) => d.area, (d) => d.crashType);
      const series = d3.stack().keys(CRASH_TYPES).value(([, types], key) => types.get(key)?.share ?? 0)([...byArea].sort((a, b) => REMOTENESS.indexOf(a[0]) - REMOTENESS.indexOf(b[0])));
      const x = d3.scaleLinear().domain([0, 100]).range([left, width - MARGIN.right]);
      const y = d3.scaleBand().domain(REMOTENESS).range([MARGIN.top, height - MARGIN.bottom]).padding(0.3);

      svg.append("g").attr("class", "axis").attr("transform", `translate(0,${height - MARGIN.bottom})`)
        .call(d3.axisBottom(x).ticks(narrow ? 4 : 10).tickFormat((d) => `${d}%`));
      svg.append("g").attr("class", "axis axis-names").attr("transform", `translate(${left},0)`)
        .call(d3.axisLeft(y).tickSize(0).tickPadding(12).tickFormat((a) => (narrow ? a.replace("Major ", "") : a)));

      const groups = svg.append("g").selectAll("g").data(series).join("g").attr("class", "segment-group").attr("data-key", (s) => s.key)
        .attr("fill", (s) => CRASH_COLORS[s.key]);
      const segs = groups.selectAll("rect").data((s) => s.map((d) => Object.assign(d, { key: s.key }))).join("rect")
        .attr("class", "mark").attr("stroke", "#fff").attr("stroke-width", 2)
        .attr("x", (d) => x(d[0])).attr("width", (d) => Math.max(0, x(d[1]) - x(d[0])))
        .attr("y", (d) => y(d.data[0])).attr("height", y.bandwidth());
      addTooltip(segs, (d) => `<strong>${d.data[0]}: ${d.key}</strong><br>${fmt1(d[1] - d[0])}% of car occupant cases<br>${fmtInt(d.data[1].get(d.key).cases)} cases`);

      // Labels inside segments that are wide enough; dark text on light segments, white on dark (a11y contrast).
      groups.selectAll("text").data((s) => s.map((d) => Object.assign(d, { key: s.key }))).join("text")
        .filter((d) => x(d[1]) - x(d[0]) > (narrow ? 44 : 52))
        .attr("class", "segment-label").attr("data-key", (d) => d.key)
        .attr("x", (d) => (x(d[0]) + x(d[1])) / 2).attr("y", (d) => y(d.data[0]) + y.bandwidth() / 2 + 6).attr("text-anchor", "middle")
        .attr("fill", (d) => (d.key === "Other" || d.key === "Hit a fixed object" ? COLORS.ink : "#fff")).text((d) => `${x(d[1]) - x(d[0]) > 70 ? fmt1(d[1] - d[0]) : Math.round(d[1] - d[0])}%`); // 1 decimal when it fits, to match the story text
    },
    apply(el, state) {
      const f = state.focus;
      d3.select(el).selectAll(".segment-group").classed("dim", (s) => !!f && s.key !== f);
    },
  };
}
