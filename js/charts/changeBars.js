// changeBars.js - Scene 3 twist: change in hospitalisations from 2019 to 2020 by road user group.
// AI acknowledgement: drafted with Claude (Anthropic). Prompt summary: "diverging bars from zero, the
// highlighted road user linked to the other charts". The team wrote the story text around it.
import { COLORS, MARGIN, NARROW, PLURAL, fmtInt, fmtChange } from "../constants.js";
import { addTooltip, showEmpty, createSvg, setShared } from "../interactions.js";

export function changeBars(data, from = 2019, to = 2020) {
  return {
    draw(el, width, height) {
      // TODO (Stand-Up 3 task): move this % change into KNIME, so all derived numbers come from the workflow.
      const lookup = d3.index(data, (d) => d.year, (d) => d.group);
      const before = lookup.get(from);
      const after = lookup.get(to);
      if (!before || !after) return showEmpty(el, `No data for ${from} or ${to}.`);
      const rows = [...before.keys()].filter((g) => after.has(g)).map((g) => {
        const a = before.get(g).hospitalisations;
        const b = after.get(g).hospitalisations;
        return { group: g, from: a, to: b, change: ((b - a) / a) * 100 };
      }).sort((p, q) => q.change - p.change);

      const narrow = width < NARROW;
      const left = narrow ? 128 : 160; // room for the road user names
      const svg = createSvg(el, {
        width, height, id: "change",
        title: `Change in hospitalisations from ${from} to ${to} by road user group`,
        desc: rows.map((d) => `${PLURAL[d.group]} ${fmtChange(d.change)}%`).join("; "),
      });

      // Bars grow left or right from zero, so a fall and a rise share one scale.
      const pad = narrow ? 2.1 : 1.4; // room for the value labels at the bar ends
      const x = d3.scaleLinear().domain([d3.min(rows, (d) => d.change) * pad, d3.max(rows, (d) => d.change) * pad]).nice()
        .range([left, width - MARGIN.right]);
      const y = d3.scaleBand().domain(rows.map((d) => d.group)).range([MARGIN.top, height - MARGIN.bottom]).padding(0.28);

      svg.append("g").attr("class", "grid").attr("transform", `translate(0,${height - MARGIN.bottom})`)
        .call(d3.axisBottom(x).ticks(narrow ? 4 : 6).tickSize(-(height - MARGIN.top - MARGIN.bottom)).tickFormat(""));
      svg.append("g").attr("class", "axis").attr("transform", `translate(0,${height - MARGIN.bottom})`)
        .call(d3.axisBottom(x).ticks(narrow ? 4 : 6).tickFormat((d) => `${d > 0 ? "+" : ""}${d}%`));
      svg.append("g").attr("class", "axis axis-names").attr("transform", `translate(${left},0)`)
        .call(d3.axisLeft(y).tickSize(0).tickPadding(10).tickFormat((g) => (narrow && g === "Other" ? "Others" : PLURAL[g])));

      const bars = svg.append("g").selectAll("rect").data(rows).join("rect")
        .attr("class", "mark bar").attr("data-group", (d) => d.group).attr("rx", 3)
        .attr("x", (d) => x(Math.min(0, d.change))).attr("width", (d) => Math.abs(x(d.change) - x(0)))
        .attr("y", (d) => y(d.group)).attr("height", y.bandwidth())
        .on("click", (event, d) => setShared({ roadUser: d.group }))
        .on("keydown", (event, d) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setShared({ roadUser: d.group }); } });
      addTooltip(bars, (d) => `<strong>${PLURAL[d.group]}</strong><br>${fmtInt(d.from)} in ${from} → ${fmtInt(d.to)} in ${to}<br>${fmtChange(d.change)}%<br><em>Click or press Enter to highlight</em>`);
      bars.attr("role", "button"); // a11y: these bars are controls, so screen readers announce them as buttons

      svg.append("g").selectAll("text").data(rows).join("text")
        .attr("class", "label value").attr("data-group", (d) => d.group)
        .attr("x", (d) => x(d.change) + (d.change >= 0 ? 8 : -8)).attr("y", (d) => y(d.group) + y.bandwidth() / 2 + 6)
        .attr("text-anchor", (d) => (d.change >= 0 ? "start" : "end")).text((d) => `${fmtChange(d.change)}%`);
      svg.append("line").attr("class", "zero").attr("x1", x(0)).attr("x2", x(0)).attr("y1", MARGIN.top - 6).attr("y2", height - MARGIN.bottom);
      svg.append("text").attr("class", "label-quiet").attr("x", x(0) - 6).attr("y", MARGIN.top - 10).attr("text-anchor", "end").text("fell ←");
      svg.append("text").attr("class", "label-quiet").attr("x", x(0) + 6).attr("y", MARGIN.top - 10).text("→ rose");
    },
    // Linked highlight: the selected road user is pink and bold, the rest grey.
    apply(el, state) {
      const f = state.roadUser;
      d3.select(el).selectAll(".bar").attr("fill", function () { return this.dataset.group === f ? COLORS.accent : COLORS.greyLight; })
        .attr("aria-pressed", function () { return this.dataset.group === f; });
      d3.select(el).selectAll(".value").classed("label-strong", function () { return this.dataset.group === f; });
    },
  };
}
