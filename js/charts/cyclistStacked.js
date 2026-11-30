// cyclistStacked.js - Scene 3: share of cyclist hospitalisations by what they collided with, per year.
// AI acknowledgement: drafted with Claude (Anthropic). Prompt summary: "100% stacked bars per year with
// direct labels and a step-by-step highlight". The team chose the grouping of counterparties in KNIME.
import { COLORS, MARGIN, COUNTERPARTY_ORDER, NARROW, fmtInt, fmt1 } from "../constants.js";
import { addTooltip, showEmpty, createSvg } from "../interactions.js";

export const COUNTERPARTY_COLORS = {
  "Non-collision": COLORS.accent,
  "Car or van": COLORS.second,
  "Other or unspecified": "url(#hatch)", // a11y: pattern, so "unknown" never reads as a real category colour
  "Fixed object": COLORS.third,
  "Another cyclist": COLORS.greyLight,
  Other: COLORS.greyPale,
};

export function cyclistStacked(data) {
  return {
    draw(el, width, height) {
      if (!data.length) return showEmpty(el, "No cyclist data to show. Check data/cyclist_counterparty_by_year.csv.");
      const narrow = width < NARROW;
      const m = { ...MARGIN, right: narrow ? 16 : 190 };
      const years = [...new Set(data.map((d) => d.year))].sort();
      const svg = createSvg(el, {
        width, height, id: "cyclists",
        title: "Share of cyclist hospitalisations by what they collided with, 2011 to 2021",
        desc: "Every year 42 to 46 percent of cyclist injuries involve no collision, and about 19 to 23 percent involve a car or van.",
      });

      // d3.stack needs one entry per year; d3.index looks up each year's share for each counterparty.
      const byYear = d3.index(data, (d) => d.year, (d) => d.group);
      const series = d3.stack().keys(COUNTERPARTY_ORDER).value(([, groups], key) => groups.get(key)?.share ?? 0)(byYear);
      const x = d3.scaleBand().domain(years).range([m.left, width - m.right]).padding(0.18);
      const y = d3.scaleLinear().domain([0, 100]).range([height - m.bottom, m.top]);

      svg.append("g").attr("class", "axis").attr("transform", `translate(${m.left},0)`).call(d3.axisLeft(y).ticks(5).tickFormat((d) => `${d}%`));
      svg.append("g").attr("class", "axis").attr("transform", `translate(0,${height - m.bottom})`)
        .call(d3.axisBottom(x).tickValues(narrow ? years.filter((yr, i) => i % 2 === 0) : years).tickFormat(d3.format("d")));

      // One group per counterparty, one rect per year; a 2px white gap separates the segments.
      const tip = (d) => `<strong>${d.data[0]}: ${d.key}</strong><br>${fmt1(d[1] - d[0])}% of cyclist cases<br>${fmtInt(d.data[1].get(d.key)?.hospitalisations ?? 0)} people`;
      const groups = svg.append("g").selectAll("g").data(series).join("g").attr("class", "segment-group").attr("data-key", (s) => s.key)
        .attr("fill", (s) => COUNTERPARTY_COLORS[s.key]);
      const rects = groups.selectAll("rect").data((s) => s.map((d) => Object.assign(d, { key: s.key }))).join("rect")
        .attr("class", "mark").attr("stroke", "#fff").attr("stroke-width", 2)
        .attr("x", (d) => x(d.data[0])).attr("width", x.bandwidth())
        .attr("y", (d) => y(d[1])).attr("height", (d) => Math.max(0, y(d[0]) - y(d[1])));
      addTooltip(rects, tip, false);
      addTooltip(rects.filter((d) => d.data[0] === years.at(-1)), tip); // keyboard: one stop per category (latest year)

      // Direct labels beside the last bar on wide screens; on phones the legend above does this job.
      if (!narrow) {
        const last = years.at(-1);
        const seg = (key) => series.find((s) => s.key === key).find((d) => d.data[0] === last);
        const lx = x(last) + x.bandwidth() + 10;
        ["Non-collision", "Car or van", "Other or unspecified"].forEach((key) => {
          const d = seg(key);
          svg.append("text").attr("class", "label-strong direct").attr("data-key", key).attr("x", lx).attr("y", y((d[0] + d[1]) / 2) + 5)
            .text(`${key === "Other or unspecified" ? "Unknown" : key} ${fmt1(d[1] - d[0])}%`);
        });
        const rest = seg("Fixed object")[0];
        svg.append("text").attr("class", "label direct").attr("data-key", "rest").attr("x", lx).attr("y", y((rest + 100) / 2) + 5)
          .text(`Everything else ${fmt1(100 - rest)}%`);
      }
    },
    // A step can spotlight one counterparty; the others fade but stay readable.
    apply(el, state) {
      const f = state.focus;
      d3.select(el).selectAll(".segment-group").classed("dim", (s) => !!f && s.key !== f);
      d3.select(el).selectAll(".direct").classed("dim", function () { return !!f && this.dataset.key !== f; });
    },
  };
}
