// firstNationsBars.js - Scene 5b: First Nations and non-Indigenous patients compared on three shares.
// AI acknowledgement: drafted with Claude (Anthropic). Prompt summary: "paired horizontal bars from zero,
// one solid and one hatched, values at the bar ends". The team wrote the caveat about population age.
import { COLORS, MARGIN, NARROW, fmt1 } from "../constants.js";
import { addTooltip, showEmpty, createSvg } from "../interactions.js";

const GROUPS = [
  { key: "firstNations", label: "First Nations patients", fill: COLORS.accent },
  { key: "nonIndigenous", label: "Non-Indigenous patients", fill: "url(#hatch)" }, // a11y: pattern, not only colour
];

export function firstNationsBars(data) {
  return {
    draw(el, width, height) {
      if (!data.length) return showEmpty(el, "No First Nations data to show. Check data/first_nations_profile.csv.");
      const narrow = width < NARROW;
      const top = 16;
      const svg = createSvg(el, {
        width, height, id: "fn",
        title: "Share of hospitalised road crash patients in each group, First Nations and non-Indigenous, 2011 to 2021",
        desc: data.map((d) => `${d.indicator}: ${d.firstNations}% of First Nations patients, ${d.nonIndigenous}% of non-Indigenous patients`).join("; "),
      });

      // Indicator names sit above each pair of bars, so long names never squeeze the bars on phones.
      const x = d3.scaleLinear().domain([0, d3.max(data, (d) => Math.max(d.firstNations, d.nonIndigenous)) * 1.2]).nice()
        .range([MARGIN.left - 40, width - MARGIN.right]);
      const y0 = d3.scaleBand().domain(data.map((d) => d.indicator)).range([top, height - MARGIN.bottom]).paddingInner(0.25);
      const y1 = d3.scaleBand().domain(GROUPS.map((g) => g.key)).range([30, y0.bandwidth()]).padding(0.12);

      svg.append("g").attr("class", "grid").attr("transform", `translate(0,${height - MARGIN.bottom})`)
        .call(d3.axisBottom(x).ticks(narrow ? 4 : 6).tickSize(-(height - MARGIN.bottom - top)).tickFormat(""));
      svg.append("g").attr("class", "axis").attr("transform", `translate(0,${height - MARGIN.bottom})`)
        .call(d3.axisBottom(x).ticks(narrow ? 4 : 6).tickFormat((d) => `${d}%`));

      const block = svg.append("g").selectAll("g").data(data).join("g").attr("class", "indicator").attr("data-key", (d) => d.indicator)
        .attr("transform", (d) => `translate(0,${y0(d.indicator)})`);
      block.append("text").attr("class", "label-strong").attr("x", x(0)).attr("y", 20).text((d) => d.indicator);

      const bar = block.selectAll("g.pair").data((d) => GROUPS.map((g) => ({ ...g, value: d[g.key], indicator: d.indicator }))).join("g").attr("class", "pair");
      const rects = bar.append("rect").attr("class", "mark").attr("rx", 3)
        .attr("x", x(0)).attr("y", (d) => y1(d.key)).attr("height", y1.bandwidth())
        .attr("width", (d) => x(d.value) - x(0)).attr("fill", (d) => d.fill)
        .attr("stroke", (d) => (d.key === "nonIndigenous" ? "#6E6873" : "none"));
      addTooltip(rects, (d) => `<strong>${d.indicator}</strong><br>${d.label}: ${fmt1(d.value)}%`);
      bar.append("text").attr("class", (d) => (d.key === "firstNations" ? "label-strong" : "label"))
        .attr("x", (d) => x(d.value) + 8).attr("y", (d) => y1(d.key) + y1.bandwidth() / 2 + 6)
        .text((d) => `${fmt1(d.value)}%${narrow ? "" : d.key === "firstNations" ? " First Nations" : " non-Indigenous"}`);
    },
    apply(el, state) {
      const f = state.focus;
      d3.select(el).selectAll(".indicator").classed("dim", function () { return !!f && this.dataset.key !== f; });
    },
  };
}
