// severityScatter.js - Scene 4: volume (share of cases) against severity (bed days or deaths) by road user.
// AI acknowledgement: drafted with Claude (Anthropic). Prompt summary: "scatter of share of cases vs
// severity, one shape per road user, switch between bed days and deaths". The team chose 2011-2019 in KNIME.
import { COLORS, MARGIN, NARROW, SEVERITY_ORDER, SEVERITY_GROUP, fmtInt, fmt1 } from "../constants.js";
import { addTooltip, showEmpty, createSvg, setShared } from "../interactions.js";

// a11y: one shape per road user, so points can be told apart without colour.
export const SEVERITY_SYMBOLS = {
  "Car driver": d3.symbolSquare,
  "Car passenger": d3.symbolDiamond,
  Motorcyclist: d3.symbolTriangle,
  "Pedal cyclist": d3.symbolCircle,
  Pedestrian: d3.symbolStar,
};
const MEASURES = {
  bed: { key: "bedPerCase", axis: "Average days in hospital per case", fmt: (v) => `${fmt1(v)} days` },
  died: { key: "diedPer1000", axis: "Died in hospital, per 1,000 cases", fmt: (v) => `${fmt1(v)} per 1,000` },
};

export function severityScatter(data) {
  return {
    redrawOn: ["measure"],
    draw(el, width, height, state) {
      const rows = data.filter((d) => SEVERITY_ORDER.includes(d.roadUser));
      if (!rows.length) return showEmpty(el, "No severity data to show. Check data/roaduser_severity.csv.");
      const ms = MEASURES[state.measure ?? "bed"];
      const narrow = width < NARROW;
      const m = { top: 44, right: narrow ? 24 : 40, bottom: 64, left: narrow ? 54 : 70 };
      const svg = createSvg(el, {
        width, height, id: "severity",
        title: `Share of cases against ${ms.axis.toLowerCase()}, by road user, 2011 to 2019`,
        desc: rows.map((d) => `${d.roadUser}: ${fmt1(d.share)}% of cases, ${ms.fmt(d[ms.key])}`).join("; "),
      });

      // Both axes start at zero, so "three times as long" looks three times as high.
      const x = d3.scaleLinear().domain([0, d3.max(rows, (d) => d.share) * 1.15]).nice().range([m.left, width - m.right]);
      const y = d3.scaleLinear().domain([0, d3.max(rows, (d) => d[ms.key]) * 1.18]).nice().range([height - m.bottom, m.top]);

      svg.append("g").attr("class", "grid").attr("transform", `translate(${m.left},0)`)
        .call(d3.axisLeft(y).ticks(5).tickSize(-(width - m.left - m.right)).tickFormat(""));
      svg.append("g").attr("class", "axis").attr("transform", `translate(${m.left},0)`).call(d3.axisLeft(y).ticks(5));
      svg.append("g").attr("class", "axis").attr("transform", `translate(0,${height - m.bottom})`)
        .call(d3.axisBottom(x).ticks(narrow ? 4 : 7).tickFormat((d) => `${d}%`));
      svg.append("text").attr("class", "axis-title").attr("x", m.left).attr("y", m.top - 16).text(`↑ ${ms.axis}`);
      svg.append("text").attr("class", "axis-title").attr("x", width - m.right).attr("y", height - 14).attr("text-anchor", "end")
        .text("Share of all road crash cases →");

      // Reading guide in the empty corner: top-left means few cases but the worst outcomes.
      if (!narrow) svg.append("text").attr("class", "label-quiet corner").attr("x", m.left + 12).attr("y", m.top + 18).text("Fewer cases, worse outcomes");

      const tip = (d) => `<strong>${d.roadUser}</strong><br>${fmtInt(d.cases)} cases (${fmt1(d.share)}% of all)<br>${fmt1(d.bedPerCase)} days in hospital on average<br>${fmt1(d.diedPer1000)} died per 1,000 cases<br><em>Click or press Enter to highlight</em>`;
      const pts = svg.append("g").selectAll("g").data(rows).join("g")
        .attr("class", "point").attr("data-group", (d) => SEVERITY_GROUP[d.roadUser])
        .attr("transform", (d) => `translate(${x(d.share)},${y(d[ms.key])})`);
      const marks = pts.append("path").attr("class", "mark").attr("d", (d) => d3.symbol(SEVERITY_SYMBOLS[d.roadUser], narrow ? 260 : 380)())
        .attr("stroke", "#fff").attr("stroke-width", 2)
        .on("click", (event, d) => setShared({ roadUser: SEVERITY_GROUP[d.roadUser] }))
        .on("keydown", (event, d) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setShared({ roadUser: SEVERITY_GROUP[d.roadUser] }); } });
      addTooltip(marks, tip);
      marks.attr("role", "button");

      // Direct labels: name and value beside every point, flipped left near the right edge.
      // On phones: a short name above or below the point (values stay in the tooltip and table).
      const label = pts.append("text").attr("class", "label point-label");
      if (narrow) {
        // Positions chosen per measure so no two labels collide at phone width (checked in the browser).
        const spot = state.measure === "died"
          ? { Motorcyclist: ["start", 14, 5] }
          : { "Car passenger": ["middle", 0, 30], "Pedal cyclist": ["middle", 0, 30] };
        const pos = (d) => spot[d.roadUser] ?? ["middle", 0, -16];
        label.attr("text-anchor", (d) => pos(d)[0]).attr("x", (d) => pos(d)[1]).attr("y", (d) => pos(d)[2])
          .text((d) => d.roadUser.replace("Car ", "").replace("Pedal c", "C"));
      } else {
        // Car passenger goes on the left so it never meets the (flipped) car driver label.
        const flip = (d) => x(d.share) > width - 220 || d.roadUser === "Car passenger";
        label.attr("x", (d) => (flip(d) ? -16 : 16)).attr("text-anchor", (d) => (flip(d) ? "end" : "start")).attr("y", 5)
          .text((d) => `${d.roadUser} · ${ms.fmt(d[ms.key])}`);
      }
    },
    // Linked highlight: the selected road user (both car rows for "Car occupant") turns pink.
    apply(el, state) {
      const f = state.roadUser;
      d3.select(el).selectAll(".point").each(function () {
        const on = this.dataset.group === f;
        d3.select(this).select("path").attr("fill", on ? COLORS.accent : COLORS.grey).attr("aria-pressed", on);
        d3.select(this).select("text").classed("label-strong", on);
        if (on) this.parentNode.appendChild(this); // draw the highlighted point on top
      });
    },
  };
}
