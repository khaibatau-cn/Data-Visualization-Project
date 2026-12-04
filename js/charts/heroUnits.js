// heroUnits.js - Hero: a unit chart. For every person killed on the road in 2021, about 35 were hospitalised.
// AI acknowledgement: drafted with Claude (Anthropic), Dec 2026. Prompt summary: "a grid of small person
// shapes, one white cross for a death and pink circles for hospital cases, appearing one by one".
// The team chose the ratio framing; the 2021 count comes from hook_totals.csv (KNIME).
import { ROAD_DEATHS_2021, fmtInt } from "../constants.js";
import { createSvg, showEmpty } from "../interactions.js";

export function heroUnits(data) {
  return {
    draw(el, width, height) {
      const last = data.at(-1);
      if (!last) return showEmpty(el, "No yearly totals to show.");
      const perDeath = Math.round(last.hospitalisations / ROAD_DEATHS_2021); // one shape = about 1,123 people
      const units = [{ kind: "death" }].concat(d3.range(perDeath).map(() => ({ kind: "hospital" })));
      const cols = width < 360 ? 6 : 9;
      const cell = Math.min(width / cols, (height - 8) / Math.ceil(units.length / cols));
      const svg = createSvg(el, {
        width, height, id: "units",
        title: `For every person killed on Australian roads in ${last.year}, about ${perDeath} people were hospitalised`,
        desc: `${fmtInt(last.hospitalisations)} people hospitalised and ${fmtInt(ROAD_DEATHS_2021)} people killed in ${last.year}. One white cross for the deaths and ${perDeath} pink circles for the hospitalised.`,
      });
      // a11y: the death is a cross and the hospital cases are circles, so the two differ by shape as well as colour.
      const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
      svg.append("g").selectAll("path").data(units).join("path")
        .attr("transform", (d, i) => `translate(${(i % cols) * cell + cell / 2},${Math.floor(i / cols) * cell + cell / 2})`)
        .attr("d", (d) => d3.symbol(d.kind === "death" ? d3.symbolCross : d3.symbolCircle, (cell * 0.62) ** 2)())
        .attr("fill", (d) => (d.kind === "death" ? "#FFFFFF" : "#F06292")) // a11y: lighter pink keeps 3:1 contrast on the dark hero
        .attr("opacity", reduce ? 1 : 0)
        .transition().delay((d, i) => (reduce ? 0 : 300 + i * 45)).duration(reduce ? 0 : 300).attr("opacity", 1);
    },
  };
}
