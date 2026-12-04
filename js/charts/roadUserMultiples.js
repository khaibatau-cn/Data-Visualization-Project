// roadUserMultiples.js - Question 1.3: who are the people in hospital? One small chart per road user.
// AI acknowledgement: drafted with Claude (Anthropic), Dec 2026. Prompt summary: "small multiples of
// hospitalisations by road user, one shared y scale from zero, click a panel to highlight that road user".
// The team chose the shared scale and checked the values against road_user_by_year.csv (KNIME).
import { COLORS, ROAD_USERS, PLURAL, fmtInt } from "../constants.js";
import { showEmpty, createSvg, setShared } from "../interactions.js";

export function roadUserMultiples(data) {
  return {
    draw(el, width, height) {
      if (!data.length) return showEmpty(el, "No road user data to show. Check data/road_user_by_year.csv.");
      const cols = width >= 760 ? 5 : width >= 480 ? 3 : 2;
      const rowsN = Math.ceil(ROAD_USERS.length / cols);
      const cw = width / cols;
      const ch = height / rowsN;
      const years = d3.extent(data, (d) => d.year);
      const svg = createSvg(el, {
        width, height, id: "multiples",
        title: "People hospitalised per year by road user, 2011 to 2021, one small chart each on the same scale",
        desc: ROAD_USERS.map((g) => {
          const s = data.filter((d) => d.group === g);
          return `${PLURAL[g]}: ${fmtInt(s[0]?.hospitalisations)} in ${years[0]}, ${fmtInt(s.at(-1)?.hospitalisations)} in ${years[1]}`;
        }).join("; "),
      });

      // One shared y scale from zero: the panels can be compared by size as well as by shape.
      const top = cols === 2 ? 58 : 66; // room for the name and the 2011 → 2021 numbers above the plot
      const pad = { left: 46, right: 14, bottom: 30 };
      const y = d3.scaleLinear().domain([0, d3.max(data, (d) => d.hospitalisations)]).nice().range([ch - pad.bottom, top]);
      const x = d3.scaleLinear().domain(years).range([pad.left + 10, cw - pad.right - 10]); // inset so "0" and "2011" never touch

      const panel = svg.append("g").selectAll("g").data(ROAD_USERS).join("g")
        .attr("class", "multiple").attr("data-group", (g) => g)
        .attr("transform", (g, i) => `translate(${(i % cols) * cw},${Math.floor(i / cols) * ch})`)
        // a11y: each panel is a button that highlights its road user in every chart
        .attr("tabindex", 0).attr("role", "button")
        .attr("aria-label", (g) => {
          const s = data.filter((d) => d.group === g);
          return `${PLURAL[g]}: ${fmtInt(s[0].hospitalisations)} in ${years[0]}, ${fmtInt(s.at(-1).hospitalisations)} in ${years[1]}. Press Enter to highlight.`;
        })
        .on("click", (event, g) => setShared({ roadUser: g }))
        .on("keydown", (event, g) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setShared({ roadUser: g }); } });

      panel.append("rect").attr("class", "panel-bg").attr("x", 4).attr("y", 4).attr("width", cw - 8).attr("height", ch - 8).attr("rx", 12);
      panel.each(function (g) {
        const p = d3.select(this);
        const s = data.filter((d) => d.group === g);
        p.append("g").attr("class", "axis").attr("transform", `translate(${pad.left},0)`)
          .call(d3.axisLeft(y).ticks(2).tickFormat(d3.format("~s"))); // 0, 10k, 20k: few ticks for small panels
        p.append("g").attr("class", "axis").attr("transform", `translate(0,${ch - pad.bottom})`)
          .call(d3.axisBottom(x).tickValues(years).tickFormat(d3.format("d")));
        p.append("path").datum(s).attr("class", "multiple-area")
          .attr("d", d3.area().x((d) => x(d.year)).y0(y(0)).y1((d) => y(d.hospitalisations)));
        p.append("path").datum(s).attr("class", "series-line multiple-line").attr("d", d3.line().x((d) => x(d.year)).y((d) => y(d.hospitalisations)));
        p.append("text").attr("class", "label-strong").attr("x", 14).attr("y", cols === 2 ? 24 : 26).text(PLURAL[g]);
        p.append("text").attr("class", "label-quiet small").attr("x", 14).attr("y", cols === 2 ? 42 : 45)
          .text(`${fmtInt(s[0].hospitalisations)} → ${fmtInt(s.at(-1).hospitalisations)}`);
      });
    },
    // Linked highlight: the selected road user is drawn in pink, the others in grey.
    apply(el, state) {
      d3.select(el).selectAll(".multiple").each(function (g) {
        const on = g === state.roadUser;
        d3.select(this).classed("is-on", on).attr("aria-pressed", on);
        d3.select(this).select(".multiple-line").attr("stroke", on ? COLORS.accent : COLORS.grey);
        d3.select(this).select(".multiple-area").attr("fill", on ? COLORS.accent : COLORS.greyLight).attr("opacity", on ? 0.18 : 0.35);
      });
    },
  };
}
