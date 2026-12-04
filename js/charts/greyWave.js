// greyWave.js - Scene 2: hospitalisations by age group for one road user, as growth since 2011 or as counts.
// AI acknowledgement: drafted with Claude (Anthropic). Prompt summary: "one line per age group, older ages
// highlighted, switch road user and index/count/rate, labels at the line ends". Dec 2026: Claude added the
// rate per 100,000 measure (ABS population joined in KNIME). The team chose the highlights.
import { COLORS, MARGIN, AGE_ORDER, SERIES_NOTES, NARROW, PLURAL, fmtInt } from "../constants.js";
import { addTooltip, showEmpty, createSvg, spreadLabels } from "../interactions.js";

// The two oldest groups carry the story; each gets its own colour AND marker shape (a11y).
const STYLE = {
  "75+": { color: COLORS.accent, symbol: d3.symbolCircle },
  "65-74": { color: COLORS.second, symbol: d3.symbolSquare },
};

export function greyWave(data) {
  return {
    redrawOn: ["roadUser", "measure"],
    draw(el, width, height, state) {
      const user = state.roadUser ?? "Pedal cyclist";
      const measure = state.measure ?? "index";
      // Three measures, one per question: growth (index), size (count) and risk (rate per 100,000 people of that age).
      const KEY = { index: "index", count: "hospitalisations", rate: "rate" };
      const rows = data.filter((d) => d.group === user && !Number.isNaN(d[KEY[measure]]));
      if (!rows.length) return showEmpty(el, `No age data for ${PLURAL[user] ?? user}. Pick another road user.`);

      const value = (d) => d[KEY[measure]];
      const series = d3.groups(rows, (d) => d.age).sort((a, b) => AGE_ORDER.indexOf(a[0]) - AGE_ORDER.indexOf(b[0]));
      const narrow = width < NARROW;
      const m = { ...MARGIN, right: narrow ? 92 : 110 }; // room for the end labels
      const svg = createSvg(el, {
        width, height, id: "wave",
        title: `${PLURAL[user]} hospitalised by age group, 2011 to 2021, ${{ index: "as growth since 2011 (2011 = 100)", count: "number of people", rate: "per 100,000 people of that age" }[measure]}`,
        desc: series.map(([age, s]) => `${age}: ${value(s.at(-1))} in 2021`).join("; "),
      });

      // Both measures start at zero; the index gets a reference line at 100 (the 2011 level).
      const x = d3.scaleLinear().domain(d3.extent(rows, (d) => d.year)).range([m.left, width - m.right]);
      const y = d3.scaleLinear().domain([0, d3.max(rows, value) * 1.08]).nice().range([height - m.bottom, m.top]);

      svg.append("g").attr("class", "grid").attr("transform", `translate(${m.left},0)`)
        .call(d3.axisLeft(y).ticks(5).tickSize(-(width - m.left - m.right)).tickFormat(""));
      svg.append("g").attr("class", "axis").attr("transform", `translate(${m.left},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(measure === "rate" ? d3.format("~g") : fmtInt));
      svg.append("g").attr("class", "axis").attr("transform", `translate(0,${height - m.bottom})`)
        .call(d3.axisBottom(x).ticks(narrow ? 6 : 11).tickPadding(10).tickFormat(d3.format("d")));
      svg.append("text").attr("class", "axis-title").attr("x", m.left).attr("y", m.top - 10)
        .text({ index: narrow ? "Index, 2011 = 100" : "Index, 2011 = 100 (300 = three times as many)", count: "People hospitalised per year",
          rate: narrow ? "Per 100,000 of that age" : "Hospitalised per 100,000 people of that age" }[measure]);

      // Data breaks: short dashed lines from the top, so readers know the later years are undercounted.
      SERIES_NOTES.filter((n) => n.year !== 2020).forEach((n) => {
        svg.append("line").attr("class", "note-line").attr("x1", x(n.year)).attr("x2", x(n.year)).attr("y1", m.top).attr("y2", m.top + 40);
        svg.append("text").attr("class", "label-quiet small").attr("x", x(n.year) + 4).attr("y", m.top + 16).text(n.short);
      });
      if (measure === "index") {
        svg.append("line").attr("class", "reference").attr("x1", m.left).attr("x2", width - m.right).attr("y1", y(100)).attr("y2", y(100));
        svg.append("text").attr("class", "label-quiet").attr("x", x(2016)).attr("y", y(100) + 20).attr("text-anchor", "middle").text("2011 level = 100");
      }

      // Grey lines first, highlighted lines on top so they are never hidden.
      const ordered = [...series].sort((a, b) => (STYLE[a[0]] ? 1 : 0) - (STYLE[b[0]] ? 1 : 0));
      const line = d3.line().x((d) => x(d.year)).y((d) => y(value(d)));
      const g = svg.append("g").selectAll("g").data(ordered).join("g")
        .attr("class", (d) => `age-line ${STYLE[d[0]] ? "is-key" : "is-context"}`).attr("data-age", (d) => d[0]);
      g.append("path").attr("class", "series-line").attr("d", (d) => line(d[1]))
        .attr("stroke", (d) => STYLE[d[0]]?.color ?? COLORS.greyLight).attr("stroke-width", (d) => (STYLE[d[0]] ? 3.5 : 2));

      // Markers only on the highlighted lines; these are the keyboard stops (22 instead of 77).
      const tip = (d) => `<strong>${PLURAL[user]}, aged ${d.age}</strong><br>${d.year}: ${fmtInt(d.hospitalisations)} people<br>Index ${d.index} (2011 = 100)<br>${d.rate} per 100,000 of that age`;
      const marks = g.filter((d) => STYLE[d[0]]).selectAll("path.mark").data((d) => d[1]).join("path")
        .attr("class", "mark").attr("transform", (d) => `translate(${x(d.year)},${y(value(d))})`)
        .attr("d", (d) => d3.symbol(STYLE[d.age].symbol, 70)()).attr("fill", (d) => STYLE[d.age].color).attr("stroke", "#fff").attr("stroke-width", 1.5);
      addTooltip(marks, tip);
      addTooltip(g.filter((d) => !STYLE[d[0]]).select("path"), (d) => tip(d[1].at(-1)), false);

      // End labels: every line is named directly, so the legend is a backup, not the only key.
      const ends = spreadLabels(series.map(([age, s]) => ({ age, y: y(value(s.at(-1))), d: s.at(-1) })), 21, m.top, height - m.bottom - 10);
      svg.append("g").selectAll("text").data(ends).join("text")
        .attr("class", (d) => (STYLE[d.age] ? "label-strong end-label" : "label-quiet end-label")).attr("data-age", (d) => d.age)
        .attr("x", width - m.right + 8).attr("y", (d) => d.ly + 5)
        .text((d) => {
          if (measure === "count") return `${d.age} · ${narrow ? d3.format(".2~s")(d.d.hospitalisations) : fmtInt(d.d.hospitalisations)}`;
          if (measure === "rate") return `${d.age} · ${d.d.rate}`;
          return narrow ? `${d.age} · ${Math.round(d.d.index)}` : `${d.age} · ×${(d.d.index / 100).toFixed(1)}`; // index 328 = ×3.3
        });
    },
    // Scroll steps can fade the context lines to put all attention on the two oldest groups.
    apply(el, state) {
      d3.select(el).selectAll(".is-context").classed("dim", !!state.focusOld);
    },
  };
}
