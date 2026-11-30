// hookLine.js - Scene 1: hospitalisations per year against the 2018-20 baseline and the 30% target.
// AI acknowledgement: drafted with Claude (Anthropic). Prompt summary: "line chart from zero with the
// baseline, the target and the data breaks revealed step by step". The team chose the steps and wording.
import { COLORS, MARGIN, SERIES_NOTES, NARROW, fmtInt } from "../constants.js";
import { addTooltip, showEmpty, createSvg } from "../interactions.js";

export function hookLine(data) {
  return {
    draw(el, width, height) {
      if (!data.length) return showEmpty(el, "No yearly totals to show. Check data/hook_totals.csv.");
      const first = data[0];
      const last = data[data.length - 1];
      const narrow = width < NARROW;
      const m = { ...MARGIN, right: narrow ? 20 : 36 };
      const svg = createSvg(el, {
        width, height, id: "hook",
        title: "Road crash hospitalisations per year, 2011 to 2021",
        desc: `Hospitalisations rose from ${fmtInt(first.hospitalisations)} in ${first.year} to ${fmtInt(last.hospitalisations)} in ${last.year}, level with the 2018 to 2020 average of ${fmtInt(Math.round(first.baseline))} and far above the target of ${fmtInt(Math.round(first.target))}.`,
      });

      // The y axis starts at zero, so the gap to the target is shown at its true size.
      const x = d3.scaleLinear().domain(d3.extent(data, (d) => d.year)).range([m.left, width - m.right]);
      const y = d3.scaleLinear().domain([0, d3.max(data, (d) => d.hospitalisations) * 1.12]).nice().range([height - m.bottom, m.top]);

      svg.append("g").attr("class", "grid").attr("transform", `translate(${m.left},0)`)
        .call(d3.axisLeft(y).ticks(5).tickSize(-(width - m.left - m.right)).tickFormat(""));
      svg.append("g").attr("class", "axis").attr("transform", `translate(${m.left},0)`)
        .call(d3.axisLeft(y).ticks(5).tickFormat(narrow ? d3.format("~s") : fmtInt));
      svg.append("g").attr("class", "axis").attr("transform", `translate(0,${height - m.bottom})`)
        .call(d3.axisBottom(x).ticks(narrow ? 6 : data.length).tickPadding(10).tickFormat(d3.format("d")));

      // Layer 3: data issues. Vertical dashed lines at each break; labels sit in the empty space near
      // the zero line, staggered so they never collide with each other or the data.
      const notes = svg.append("g").attr("class", "layer layer-notes");
      SERIES_NOTES.forEach((n, i) => {
        if (n.year < first.year || n.year > last.year) return;
        const nx = x(n.year);
        const end = nx > width - 160;
        notes.append("line").attr("class", "note-line").attr("x1", nx).attr("x2", nx).attr("y1", m.top + 4).attr("y2", height - m.bottom);
        notes.append("text").attr("class", "label-quiet").attr("x", nx + (end ? -6 : 6)).attr("y", height - m.bottom - 14 - (SERIES_NOTES.length - 1 - i) * 22)
          .attr("text-anchor", end ? "end" : "start").text(narrow ? n.short : n.long);
      });

      // Layer 2: the 2018-20 baseline and the target, both straight from the KNIME columns.
      const goal = svg.append("g").attr("class", "layer layer-target");
      goal.append("rect").attr("class", "gap-band").attr("x", x(2021) - 8).attr("width", 16)
        .attr("y", y(last.hospitalisations)).attr("height", y(first.target) - y(last.hospitalisations));
      [
        { v: first.baseline, cls: "reference", text: `2018–20 average ${fmtInt(Math.round(first.baseline))}` },
        { v: first.target, cls: "reference target", text: `2030 target ${fmtInt(Math.round(first.target))} (30% fewer)` },
      ].forEach((r) => {
        goal.append("line").attr("class", r.cls).attr("x1", m.left).attr("x2", width - m.right).attr("y1", y(r.v)).attr("y2", y(r.v));
        goal.append("text").attr("class", "label").attr("x", m.left + 8).attr("y", y(r.v) + (r.cls === "reference" ? 22 : -10)).text(r.text);
      });
      const gapMid = (y(last.hospitalisations) + y(first.target)) / 2;
      goal.append("text").attr("class", "label-strong").attr("text-anchor", "end").attr("x", x(2021) - 14).attr("y", gapMid + 5)
        .text(narrow ? "Gap" : "Gap to the target");

      // Layer 1: the line itself, drawn with a stroke animation the first time it appears.
      const line = d3.line().x((d) => x(d.year)).y((d) => y(d.hospitalisations));
      const path = svg.append("path").datum(data).attr("class", "series-line").attr("stroke", COLORS.accent).attr("d", line);
      const len = path.node().getTotalLength();
      path.attr("stroke-dasharray", `${len} ${len}`).attr("stroke-dashoffset", len)
        .transition().duration(matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1400).attr("stroke-dashoffset", 0);

      const points = svg.append("g").selectAll("circle").data(data).join("circle")
        .attr("class", "mark").attr("cx", (d) => x(d.year)).attr("cy", (d) => y(d.hospitalisations))
        .attr("r", 6).attr("fill", COLORS.accent).attr("stroke", "#fff").attr("stroke-width", 2);
      addTooltip(points, (d) => `<strong>${d.year}</strong><br>${fmtInt(d.hospitalisations)} people hospitalised`);

      svg.append("text").attr("class", "label-strong big").attr("text-anchor", "end")
        .attr("x", x(last.year)).attr("y", y(last.hospitalisations) - 16).text(`${fmtInt(last.hospitalisations)} in ${last.year}`);
    },
    // Each scroll step reveals one more layer.
    apply(el, state) {
      const show = state.show ?? 1;
      d3.select(el).select(".layer-target").classed("hidden", show < 2);
      d3.select(el).select(".layer-notes").classed("hidden", show < 3);
    },
  };
}
