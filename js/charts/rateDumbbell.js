// rateDumbbell.js - Question 2.2: is the grey wave just because there are more older Australians?
// Compares the rate per 100,000 people of each age in 2011 and 2021 for one road user.
// AI acknowledgement: drafted with Claude (Anthropic), Dec 2026. Prompt summary: "dumbbell chart of rate per
// 100,000 by age group, 2011 vs 2021, for the highlighted road user". The team checked the rates against
// age_roaduser_by_year.csv (ABS population joined in KNIME).
import { COLORS, AGE_ORDER, NARROW, PLURAL } from "../constants.js";
import { addTooltip, showEmpty, createSvg } from "../interactions.js";

const OLD = ["65-74", "75+"];

export function rateDumbbell(data, from = 2011, to = 2021) {
  return {
    redrawOn: ["roadUser"],
    draw(el, width, height, state) {
      const user = state.roadUser === "Other" || !state.roadUser ? "Pedal cyclist" : state.roadUser;
      const pick = (year) => d3.index(data.filter((d) => d.group === user && d.year === year && !Number.isNaN(d.rate)), (d) => d.age);
      const a = pick(from);
      const b = pick(to);
      const rows = AGE_ORDER.filter((age) => a.has(age) && b.has(age)).map((age) => ({ age, from: a.get(age), to: b.get(age) }));
      if (!rows.length) return showEmpty(el, `No rate data for ${PLURAL[user]}. Check the Rate_100k column in data/age_roaduser_by_year.csv.`);

      const narrow = width < NARROW;
      const m = { top: 40, right: narrow ? 116 : 150, bottom: 44, left: 70 };
      const svg = createSvg(el, {
        width, height, id: "dumbbell",
        title: `${PLURAL[user]} hospitalised per 100,000 people of each age, ${from} and ${to}`,
        desc: rows.map((r) => `aged ${r.age}: ${r.from.rate} in ${from}, ${r.to.rate} in ${to}`).join("; "),
      });

      // Rates start at zero, so the distance between the two dots is the real change in risk.
      const x = d3.scaleLinear().domain([0, d3.max(rows, (r) => Math.max(r.from.rate, r.to.rate)) * 1.08]).nice().range([m.left, width - m.right]);
      const y = d3.scaleBand().domain(rows.map((r) => r.age)).range([m.top, height - m.bottom]).padding(0.35);
      svg.append("g").attr("class", "grid").attr("transform", `translate(0,${height - m.bottom})`)
        .call(d3.axisBottom(x).ticks(narrow ? 4 : 6).tickSize(-(height - m.top - m.bottom)).tickFormat(""));
      svg.append("g").attr("class", "axis").attr("transform", `translate(0,${height - m.bottom})`).call(d3.axisBottom(x).ticks(narrow ? 4 : 6));
      svg.append("g").attr("class", "axis axis-names").attr("transform", `translate(${m.left},0)`)
        .call(d3.axisLeft(y).tickSize(0).tickPadding(10));
      svg.append("text").attr("class", "axis-title").attr("x", m.left).attr("y", m.top - 18)
        .text(narrow ? "Per 100,000 people of that age" : `${PLURAL[user]} hospitalised per 100,000 people of that age`);

      const row = svg.append("g").selectAll("g").data(rows).join("g").attr("class", (r) => `dumbbell ${OLD.includes(r.age) ? "is-old" : ""}`)
        .attr("transform", (r) => `translate(0,${y(r.age) + y.bandwidth() / 2})`);
      // Pink when the risk rose, blue when it fell; the arrow direction and the numbers say the same thing.
      const tone = (r) => (r.to.rate >= r.from.rate ? COLORS.accent : COLORS.second);
      row.append("line").attr("class", "dumbbell-line").attr("x1", (r) => x(r.from.rate)).attr("x2", (r) => x(r.to.rate)).attr("stroke", tone);
      // a11y: 2011 is a hollow circle and 2021 a filled one, so the years differ by shape, not only colour.
      row.append("circle").attr("class", "mark").attr("r", 7).attr("cx", (r) => x(r.from.rate)).attr("fill", "#fff").attr("stroke", COLORS.grey).attr("stroke-width", 2.5)
        .call((s) => addTooltip(s, (r) => `<strong>${PLURAL[user]}, aged ${r.age}, ${from}</strong><br>${r.from.rate} per 100,000<br>${r.from.hospitalisations} people`));
      row.append("circle").attr("class", "mark").attr("r", 8).attr("cx", (r) => x(r.to.rate)).attr("fill", tone).attr("stroke", "#fff").attr("stroke-width", 2)
        .call((s) => addTooltip(s, (r) => `<strong>${PLURAL[user]}, aged ${r.age}, ${to}</strong><br>${r.to.rate} per 100,000<br>${r.to.hospitalisations} people`));
      row.append("text").attr("class", (r) => (OLD.includes(r.age) ? "label-strong" : "label-quiet"))
        .attr("x", width - m.right + 12).attr("y", 5).text((r) => `${r.from.rate} → ${r.to.rate}`);
    },
    apply(el, state) {
      d3.select(el).selectAll(".dumbbell:not(.is-old)").classed("dim", !!state.focusOld);
    },
  };
}
