// interactions.js - shared state (the highlighted road user), tooltip, legends, tables and chart mounting.
// AI acknowledgement: drafted with Claude (Anthropic). Prompt summary: "a linked road-user highlight across
// charts, a keyboard-friendly tooltip, legends and a table view for every chart, redraw on resize".
// The team reviewed the logic and tested it with mouse, keyboard and a phone-sized window.

// ---- Shared state: one highlighted road user for Scenes 2, 3 and 4 ----
const shared = { roadUser: "Pedal cyclist" };
const listeners = [];
export const getShared = () => ({ ...shared });
export function onShared(fn) { listeners.push(fn); }
export function setShared(patch) {
  const changed = Object.keys(patch).some((k) => patch[k] !== shared[k]);
  Object.assign(shared, patch);
  if (changed) listeners.forEach((fn) => fn(getShared()));
}

// ---- Tooltip ----
const tooltip = d3.select("body").append("div").attr("class", "tooltip").attr("role", "status");

// Shows the tooltip next to the mouse, or next to the mark when it was reached by keyboard.
// Viewport (fixed) coordinates, because the chart figure is sticky and does not scroll with the page.
let tipSource = null; // "mouse" or "keyboard"
export function showTooltip(event, html) {
  const box = event.currentTarget.getBoundingClientRect();
  tipSource = event.clientX === undefined ? "keyboard" : "mouse";
  const x = event.clientX ?? box.right;
  const y = event.clientY ?? box.top;
  // Measure the real box (from the corner, so its width isn't squeezed).
  const node = tooltip.html(html).classed("visible", true).style("left", "0px").style("top", "0px").node();
  const { width: w, height: h } = node.getBoundingClientRect();
  // The part of the page the reader can see right now (visualViewport also covers phone zoom and toolbars).
  const vv = window.visualViewport;
  const x0 = vv ? vv.offsetLeft : 0, y0 = vv ? vv.offsetTop : 0;
  const x1 = x0 + (vv ? vv.width : document.documentElement.clientWidth);
  const y1 = y0 + (vv ? vv.height : document.documentElement.clientHeight);
  const touch = matchMedia("(hover: none)").matches || x1 - x0 < 600;
  const pad = 8, gap = touch ? 3 : 10; // phones: almost touching the point, so it is clear which value it shows
  let left, top;
  if (touch) {
    // Phones: the finger covers the point, so sit just above it (below if no room), centred on it.
    left = x - w / 2;
    top = y - h - gap >= y0 + pad ? y - h - gap : y + gap;
  } else {
    // Mouse: beside the pointer, on whichever side has room. The cursor arrow fills part of the gap on
    // the right, so the left gap is smaller to look the same distance.
    left = x + gap + w <= x1 - pad ? x + gap : x - 4 - w;
    top = y - h / 2;
  }
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi));
  tooltip.style("left", `${clamp(left, x0 + pad, x1 - w - pad)}px`)
    .style("top", `${clamp(top, y0 + pad, y1 - h - pad)}px`);
}
export function hideTooltip() { tooltip.classed("visible", false); tipSource = null; }

// Scrolling moves the story under a still mouse (steps can even switch the tab), so after each scroll
// re-check what is under the pointer: update the tooltip for that mark, or hide it.
const pointer = { x: 0, y: 0, mouse: false };
window.addEventListener("pointermove", (e) => {
  Object.assign(pointer, { x: e.clientX, y: e.clientY, mouse: e.pointerType === "mouse" }); // not touch: no tips while swiping
}, { passive: true });
function recheckTooltip() {
  if (tipSource === "keyboard") {
    const el = document.activeElement;
    if (el?.classList.contains("has-tip") && el.getBoundingClientRect().width) el.dispatchEvent(new FocusEvent("focus"));
    else hideTooltip();
    return;
  }
  if (!pointer.mouse) return;
  const mark = document.elementFromPoint(pointer.x, pointer.y)?.closest(".has-tip");
  if (mark) mark.dispatchEvent(new MouseEvent("mousemove", { clientX: pointer.x, clientY: pointer.y }));
  else if (tipSource) hideTooltip();
}
let scrollQueued = false, settleTimer;
window.addEventListener("scroll", () => {
  clearTimeout(settleTimer);
  settleTimer = setTimeout(recheckTooltip, 600); // once more after a step's tab switch and transition finish
  if (scrollQueued) return;
  scrollQueued = true;
  requestAnimationFrame(() => { scrollQueued = false; recheckTooltip(); });
}, { passive: true });

// a11y: data marks get the same text by mouse, keyboard (Tab) and screen reader.
export function addTooltip(selection, labelFn, focusable = true) {
  selection.classed("has-tip", true)
    .on("mousemove", (event, d) => showTooltip(event, labelFn(d))).on("mouseleave", hideTooltip);
  if (focusable) {
    selection.attr("tabindex", 0).attr("role", "img").attr("aria-label", (d) => labelFn(d).replace(/<[^>]+>/g, " "))
      .on("focus", (event, d) => showTooltip(event, labelFn(d))).on("blur", hideTooltip);
  }
}

// Shown instead of a blank chart when a file is missing or a selection leaves no rows.
export function showEmpty(el, message) {
  d3.select(el).selectAll("*").remove();
  d3.select(el).append("p").attr("class", "empty").text(message);
}

// a11y: an SVG sized to its container, with a title and description for screen readers.
export function createSvg(el, { width, height, id, title, desc }) {
  d3.select(el).selectAll("*").remove();
  const svg = d3.select(el).append("svg")
    .attr("width", width).attr("height", height).attr("viewBox", `0 0 ${width} ${height}`)
    .attr("role", "group").attr("aria-labelledby", `${id}-title ${id}-desc`);
  svg.append("title").attr("id", `${id}-title`).text(title);
  svg.append("desc").attr("id", `${id}-desc`).text(desc);
  return svg;
}

// Mounts a chart: draws it at the container's real size (so text stays at its CSS size on phones),
// redraws when the size changes, and re-applies the story state on every scroll step.
// chart = { draw(el, width, height, state), apply(el, state), redrawOn: [state keys that need a full redraw] }
export function mountChart(selector, chart, initial = {}) {
  const el = document.querySelector(selector);
  let state = { ...initial };
  let size = [0, 0];
  const redraw = () => { chart.draw(el, size[0], size[1], state); chart.apply?.(el, state); };
  new ResizeObserver(([entry]) => {
    const w = Math.round(entry.contentRect.width);
    const h = Math.round(entry.contentRect.height);
    if (!w || !h) return; // the panel is hidden (another question's tab is open): keep the last drawing
    if (Math.abs(w - size[0]) > 4 || Math.abs(h - size[1]) > 4) { size = [w, h]; redraw(); }
  }).observe(el);
  return {
    set(patch) {
      const full = (chart.redrawOn ?? []).some((k) => k in patch && patch[k] !== state[k]);
      state = { ...state, ...patch };
      if (!size[0]) return;
      full ? redraw() : chart.apply?.(el, state);
    },
    get state() { return { ...state }; },
  };
}

// a11y: legends are real HTML text with a swatch, so every colour has a written name next to it.
// item = { label, color, kind: "line" | "dash" | "dot-line" | "square" | "hatch" | "symbol", symbol }
export function renderLegend(selector, items) {
  const ul = d3.select(selector).attr("aria-label", "Legend").selectAll("li").data(items).join("li");
  ul.selectAll("*").remove();
  const sw = ul.append("svg").attr("width", 30).attr("height", 16).attr("aria-hidden", "true");
  sw.each(function (d) {
    const g = d3.select(this);
    if (d.kind === "line" || d.kind === "dash" || d.kind === "dot-line") {
      g.append("line").attr("x1", 2).attr("x2", 28).attr("y1", 8).attr("y2", 8).attr("stroke", d.color)
        .attr("stroke-width", d.width ?? 3).attr("stroke-dasharray", d.kind === "dash" ? "6 4" : null);
      if (d.kind === "dot-line") g.append("path").attr("transform", "translate(15,8)").attr("d", d3.symbol(d.symbol ?? d3.symbolCircle, 64)()).attr("fill", d.color);
    } else if (d.kind === "symbol") {
      g.append("path").attr("transform", "translate(15,8)").attr("d", d3.symbol(d.symbol, 110)()).attr("fill", d.color);
    } else {
      g.append("rect").attr("x", 5).attr("y", 1).attr("width", 20).attr("height", 14).attr("rx", 3)
        .attr("fill", d.kind === "hatch" ? "url(#hatch)" : d.color).attr("stroke", d.kind === "hatch" ? COLORS_HATCH : "none");
    }
  });
  ul.append("span").text((d) => d.label);
}
const COLORS_HATCH = "#6E6873";

// a11y: a plain HTML table of the same numbers, for screen readers and anyone who prefers to read values.
export function renderTable(selector, columns, rows) {
  const box = d3.select(selector);
  box.selectAll("*").remove();
  if (!rows.length) return box.append("p").attr("class", "empty").text("No rows to show.");
  const table = box.append("table");
  table.append("thead").append("tr").selectAll("th").data(columns).join("th").attr("scope", "col").text((c) => c.label);
  table.append("tbody").selectAll("tr").data(rows).join("tr").selectAll("td")
    .data((r) => columns.map((c) => (c.format ? c.format(r[c.key]) : r[c.key]))).join("td").text((v) => v);
}

// Puts the end-of-line labels in order and pushes them apart so they never overlap.
export function spreadLabels(items, minGap, top, bottom) {
  const sorted = [...items].sort((a, b) => a.y - b.y);
  sorted.forEach((d, i) => { d.ly = Math.max(d.y, i ? sorted[i - 1].ly + minGap : top); });
  for (let i = sorted.length - 1; i >= 0; i--) {
    const limit = i === sorted.length - 1 ? bottom : sorted[i + 1].ly - minGap;
    sorted[i].ly = Math.min(sorted[i].ly, limit);
  }
  return sorted;
}
