// severityDots.js - Question 4.2: are injuries worse for people who live outside the cities?
// One row per road user, one marker per remoteness area, on a scale from zero.
// AI acknowledgement: drafted with Claude (Anthropic), Dec 2026. Prompt summary: "dot plot of days in
// hospital or deaths per 1,000 by road user and remoteness, one shape per area, values listed beside each
// row". The team chose 2011-2019 (deaths complete) in KNIME and wrote the small-numbers caveat.
import { COLORS, NARROW, REMOTENESS, AREA_STYLE, PLURAL, SHORT, fmtInt, fmt1 } from "../constants.js";
import { addTooltip, showEmpty, createSvg, setShared } from "../interactions.js";

const USERS = ["Car occupant", "Motorcyclist", "Pedal cyclist", "Pedestrian"];
const MEASURES = {
  bed: { key: "bedPerCase", axis: "Average days in hospital per case", unit: "days" },
  died: { key: "diedPer1000", axis: "Died in hospital, per 1,000 cases", unit: "per 1,000" },
};

export function severityDots(data) {
  return {
    redrawOn: ["measure"],
    draw(el, width, height, state) {
      const ms = MEASURES[state.measure ?? "bed"];
      const rows = data.filter((d) => USERS.includes(d.roadUser) && REMOTENESS.includes(d.area) && !Number.isNaN(d[ms.key]));
      if (!rows.length) return showEmpty(el, "No severity data by area. Check data/remoteness_severity.csv.");
      const narrow = width < NARROW;
      const m = { top: 40, right: narrow ? 16 : 320, bottom: 48, left: narrow ? 104 : 130 };
      const svg = createSvg(el, {
        width, height, id: "sevdots",
        title: `${ms.axis} by road user and where the patient lives, 2011 to 2019`,
        desc: USERS.map((u) => `${PLURAL[u]}: ${REMOTENESS.map((a) => `${a} ${rows.find((r) => r.roadUser === u && r.area === a)?.[ms.key]}`).join(", ")}`).join(". "),
      });

      const x = d3.scaleLinear().domain([0, d3.max(rows, (d) => d[ms.key]) * 1.1]).nice().range([m.left, width - m.right]);
      const y = d3.scaleBand().domain(USERS).range([m.top, height - m.bottom]).padding(0.4);
      svg.append("g").attr("class", "grid").attr("transform", `translate(0,${height - m.bottom})`)
        .call(d3.axisBottom(x).ticks(narrow ? 4 : 6).tickSize(-(height - m.top - m.bottom)).tickFormat(""));
      svg.append("g").attr("class", "axis").attr("transform", `translate(0,${height - m.bottom})`).call(d3.axisBottom(x).ticks(narrow ? 4 : 6));
      svg.append("g").attr("class", "axis axis-names").attr("transform", `translate(${m.left},0)`)
        .call(d3.axisLeft(y).tickSize(0).tickPadding(10).tickFormat((u) => (narrow ? SHORT[u] : PLURAL[u])));
      svg.append("text").attr("class", "axis-title").attr("x", m.left).attr("y", m.top - 18).text(ms.axis);

      const row = svg.append("g").selectAll("g").data(USERS).join("g").attr("class", "sev-row").attr("data-group", (u) => u)
        .attr("transform", (u) => `translate(0,${y(u) + y.bandwidth() / 2})`);
      // The thin line shows the spread between the three areas for one road user.
      row.append("line").attr("class", "dumbbell-line").attr("stroke", COLORS.greyLight)
        .attr("x1", (u) => x(d3.min(rows.filter((r) => r.roadUser === u), (r) => r[ms.key])))
        .attr("x2", (u) => x(d3.max(rows.filter((r) => r.roadUser === u), (r) => r[ms.key])));
      const dots = row.selectAll("path").data((u) => rows.filter((r) => r.roadUser === u)).join("path")
        .attr("class", "mark").attr("transform", (d) => `translate(${x(d[ms.key])},0)`)
        .attr("d", (d) => d3.symbol(AREA_STYLE[d.area].symbol, narrow ? 120 : 170)())
        .attr("fill", (d) => AREA_STYLE[d.area].color).attr("stroke", "#fff").attr("stroke-width", 1.5)
        .on("click", (event, d) => setShared({ roadUser: d.roadUser }));
      addTooltip(dots, (d) => `<strong>${PLURAL[d.roadUser]}, ${d.area}</strong><br>${fmt1(d[ms.key])} ${ms.unit}<br>${fmtInt(d.cases)} cases, 2011–2019${d.cases < 1000 ? "<br><em>Small group: read with care</em>" : ""}`);

      // Wide screens list the three values beside each row, so the numbers can be read without hovering.
      if (!narrow) {
        row.append("text").attr("class", "label sev-values").attr("x", width - m.right + 16).attr("y", 5)
          .text((u) => REMOTENESS.map((a) => `${AREA_STYLE[a].short} ${fmt1(rows.find((r) => r.roadUser === u && r.area === a)[ms.key])}`).join(" · "));
      }
    },
    apply(el, state) {
      d3.select(el).selectAll(".sev-row").classed("dim", function () { return !!state.spotlight && this.dataset.group !== state.roadUser; });
      d3.select(el).selectAll(".sev-values").classed("label-strong", function () { return this.parentNode.dataset.group === state.roadUser; });
    },
  };
}
