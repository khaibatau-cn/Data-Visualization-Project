// constants.js - shared colours, orders, labels, sizes and number formats for every chart.
// AI acknowledgement: drafted with Claude (Anthropic). Prompt summary: "one shared palette and fixed
// category orders for all charts". The team chose the colours and checked every label against the CSVs.

// Pink = the group the story is about, blue = second focus, orange = third, greys = context.
// a11y: pink, blue and orange stay apart for the common colour-blind types, and every chart also
// uses labels, shapes or patterns, so colour is never the only cue.
export const COLORS = {
  accent: "#C2185B",
  second: "#2F5DA8",
  third: "#D98A1F",
  grey: "#9A94A0",
  greyLight: "#CFCAD2",
  greyPale: "#E4E0E7",
  ink: "#3D1A2E",
  quiet: "#6E4A5C",
};

// Fixed orders so a category keeps the same position and colour in every chart.
export const AGE_ORDER = ["0-7", "8-16", "17-25", "26-39", "40-64", "65-74", "75+"];
export const COUNTERPARTY_ORDER = ["Non-collision", "Car or van", "Other or unspecified", "Fixed object", "Another cyclist", "Other"];
export const CRASH_TYPES = ["Hit another car or van", "No collision (rollover, run-off)", "Hit a fixed object", "Other"];
export const REMOTENESS = ["Major Cities", "Regional", "Remote"];
export const SEVERITY_ORDER = ["Car driver", "Car passenger", "Motorcyclist", "Pedal cyclist", "Pedestrian"];

// Scene 4 splits car occupants into drivers and passengers, so the linked highlight maps both to one group.
export const SEVERITY_GROUP = {
  "Car driver": "Car occupant",
  "Car passenger": "Car occupant",
  Motorcyclist: "Motorcyclist",
  "Pedal cyclist": "Pedal cyclist",
  Pedestrian: "Pedestrian",
};

// Plural names used in buttons, legends and tooltips.
export const PLURAL = {
  "Car occupant": "Car occupants",
  Motorcyclist: "Motorcyclists",
  "Pedal cyclist": "Cyclists",
  Pedestrian: "Pedestrians",
  Other: "Other road users",
};

// Known data issues drawn on the time-series charts (BITRE data dictionary, September 2023).
export const SERIES_NOTES = [
  { year: 2012, short: "VIC break", long: "Victoria stops counting emergency-only cases" },
  { year: 2017, short: "NSW break", long: "NSW does the same" },
  { year: 2020, short: "COVID-19", long: "COVID-19 lockdowns" },
];

// Chart margins; width and height come from the container (see mountChart in interactions.js).
export const MARGIN = { top: 28, right: 28, bottom: 44, left: 64 };
export const NARROW = 560; // charts narrower than this use shorter labels

export const fmtInt = d3.format(",");
export const fmt1 = d3.format(".1f");
export const fmtChange = d3.format("+.1f");
