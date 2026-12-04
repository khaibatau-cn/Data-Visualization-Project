// rateLine.js - Question 1.2: is the rise in hospitalisations just population growth?
// AI acknowledgement: drafted with Claude (Anthropic), Dec 2026. Prompt summary: "two views of one trend:
// growth of cases vs growth of population (2011 = 100), then the rate per 100,000". The team checked the
// numbers against hook_totals.csv (KNIME) and wrote the step text.
import { COLORS, MARGIN, NARROW, SERIES_NOTES, fmtInt, fmt1 } from "../constants.js";
import { addTooltip, showEmpty, createSvg } from "../interactions.js";

const VIEWS = {
  index: {
    title: "Growth since 2011 (2011 = 100)",
    lines: [
      { key: "hospIndex", label: "People hospitalised", color: COLORS.accent, symbol: d3.symbolCircle },
      { key: "popIndex", label: "Australian population", color: COLORS.second, symbol: d3.symbolSquare },
    ],
  },
  rate: {
    title: "Hospitalised per 100,000 Australians",
    lines: [{ key: "rate", label: "Rate per 100,000", color: COLORS.accent, symbol: d3.symbolCircle }],
  },
};

export function rateLine(data) {
  return {
    redrawOn: ["view"],
    draw(el, width, height, state) {
      const view = VIEWS[state.view ?? "index"];
      const rows = data.filter((d) => view.lines.every((l) => !Number.isNaN(d[l.key])));
      if (!rows.length) return showEmpty(el, "No population data yet. Check the Population columns in data/hook_totals.csv.");
      const narrow = width < NARROW;
      const m = { ...MARGIN, right: narrow ? 70 : 190 };
      const last = rows.at(-1);
      const svg = createSvg(el, {
        width, height, id: "rate",
        title: `${view.title}, Australia, 2011 to 2021`,
        desc: view.lines.map((l) => `${l.label}: ${rows[0][l.key]} in 2011, ${last[l.key]} in 2021`).join(". "),
      });

      // Zero baseline for both views, so a 16% rise looks like 16% and the flat rate looks flat.
      const x = d3.scaleLinear().domain(d3.extent(rows, (d) => d.year)).range([m.left, width - m.right]);
      const y = d3.scaleLinear().domain([0, d3.max(rows, (d) => d3.max(view.lines, (l) => d[l.key])) * 1.15]).nice()
        .range([height - m.bottom, m.top]);
      svg.append("g").attr("class", "grid").attr("transform", `translate(${m.left},0)`)
        .call(d3.axisLeft(y).ticks(5).tickSize(-(width - m.left - m.right)).tickFormat(""));
      svg.append("g").attr("class", "axis").attr("transform", `translate(${m.left},0)`).call(d3.axisLeft(y).ticks(5));
      svg.append("g").attr("class", "axis").attr("transform", `translate(0,${height - m.bottom})`)
        .call(d3.axisBottom(x).ticks(narrow ? 6 : 11).tickPadding(10).tickFormat(d3.format("d")));
      svg.append("text").attr("class", "axis-title").attr("x", m.left).attr("y", m.top - 10).text(view.title);

      // COVID-19 marker only: the series breaks are explained in Question 1.1.
      const covid = SERIES_NOTES.find((n) => n.year === 2020);
      svg.append("line").attr("class", "note-line").attr("x1", x(covid.year)).attr("x2", x(covid.year)).attr("y1", m.top).attr("y2", height - m.bottom);
      svg.append("text").attr("class", "label-quiet").attr("x", x(covid.year) - 6).attr("y", height - m.bottom - 12).attr("text-anchor", "end").text(covid.short);

      const line = (key) => d3.line().x((d) => x(d.year)).y((d) => y(d[key]));
      view.lines.forEach((l) => {
        svg.append("path").datum(rows).attr("class", "series-line").attr("stroke", l.color).attr("d", line(l.key));
        const marks = svg.append("g").selectAll("path").data(rows).join("path").attr("class", "mark")
          .attr("transform", (d) => `translate(${x(d.year)},${y(d[l.key])})`).attr("d", d3.symbol(l.symbol, 64)())
          .attr("fill", l.color).attr("stroke", "#fff").attr("stroke-width", 1.5);
        addTooltip(marks, (d) => `<strong>${d.year}</strong><br>${fmtInt(d.hospitalisations)} hospitalised<br>${fmtInt(d.population)} Australians<br>${fmt1(d.rate)} per 100,000`);
      });

      // a11y: every line is named at its end, so the legend is not the only key.
      const ends = view.lines.map((l) => ({ ...l, y: y(last[l.key]) }));
      if (ends.length === 2 && Math.abs(ends[0].y - ends[1].y) < 40) { ends[0].y -= 16; ends[1].y += 16; } // keep the two labels apart
      svg.append("g").selectAll("text").data(ends).join("text").attr("class", "label-strong")
        .attr("x", x(last.year) + 10).attr("y", (d) => d.y + 5).style("fill", (d) => d.color)
        .text((d) => (narrow ? fmt1(last[d.key]) : `${d.label.replace("Australian ", "")} ${fmt1(last[d.key])}`));
      if (state.view === "rate") {
        const peak = d3.greatest(rows, (d) => d.rate);
        svg.append("text").attr("class", "label").attr("x", x(peak.year)).attr("y", y(peak.rate) - 16).attr("text-anchor", "middle")
          .text(`Peak ${fmt1(peak.rate)} (${peak.year})`);
      }
    },
  };
}
