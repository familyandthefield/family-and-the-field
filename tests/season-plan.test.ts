import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import {
  buildSeasonView,
  gardenWeek,
  parseSeasonCsv,
  shiftWeek,
  weekRangeLabel,
} from "../src/lib/season-plan.ts";

const snapshot = readFileSync(new URL("../src/data/season-snapshot.csv", import.meta.url), "utf8");

describe("garden weeks", () => {
  it("uses Isle of Man civil time and week 4 from the 22nd", () => {
    assert.deepEqual(gardenWeek(new Date("2026-11-10T12:00:00Z")), {
      year: 2026,
      month: 11,
      week: 2,
    });
    assert.equal(weekRangeLabel(gardenWeek(new Date("2026-11-10T12:00:00Z"))), "8\u201314 November");
    assert.equal(weekRangeLabel({ year: 2026, month: 11, week: 4 }), "22\u201330 November");
    assert.equal(weekRangeLabel({ year: 2026, month: 2, week: 4 }), "22\u201328 February");
    assert.equal(weekRangeLabel({ year: 2028, month: 2, week: 4 }), "22\u201329 February");
    assert.deepEqual(gardenWeek(new Date("2026-06-30T23:30:00Z")), {
      year: 2026,
      month: 7,
      week: 1,
    });
  });

  it("steps across the year without skipping a missing sheet column", () => {
    assert.deepEqual(shiftWeek({ year: 2026, month: 11, week: 2 }, 4), {
      year: 2026,
      month: 12,
      week: 2,
    });
    assert.deepEqual(shiftWeek({ year: 2026, month: 12, week: 4 }, 1), {
      year: 2027,
      month: 1,
      week: 1,
    });
  });
});

describe("season sheet parser", () => {
  it("trims names, inherits a blank crop, and keeps a short final month", () => {
    const plan = parseSeasonCsv(`Crop,Variety,Bed,Succession,January,,,December
Garlic, Picardy Wight ,,,D
,Solent Wight,,,
Mustard,Grrens,,,

Cabbage,Golden Acre ,,,h
`);
    assert.deepEqual(
      plan.varieties.map((variety) => [variety.crop, variety.variety, variety.weeks[0], variety.weeks[11][0]]),
      [
        ["Garlic", "Picardy Wight", ["D", null, null, null], null],
        ["Garlic", "Solent Wight", [null, null, null, null], null],
        ["Mustard", "Grrens", [null, null, null, null], null],
        ["Cabbage", "Golden Acre", ["H", null, null, null], null],
      ],
    );
  });

  it("reads the saved garden plan", () => {
    const plan = parseSeasonCsv(snapshot);
    const garlic = plan.varieties.find((variety) => variety.variety === "Solent Wight");
    const rocket = plan.varieties.find((variety) => variety.crop === "Rocket" && variety.variety === "Cultivated");
    const acre = plan.varieties.find((variety) => variety.variety.startsWith("Golden Acre"));
    assert.ok(garlic);
    assert.equal(garlic.crop, "Garlic");
    assert.equal(garlic.weeks.length, 12);
    assert.equal(garlic.weeks[0]?.length, 4);
    assert.ok(rocket);
    assert.equal(rocket.weeks.length, 12);
    assert.equal(acre?.variety, "Golden Acre");
    assert.equal(plan.varieties.some((variety) => !variety.crop), false);
    assert.ok(plan.varieties.length > 10);

    const march = buildSeasonView(plan, new Date("2027-03-01T12:00:00Z"));
    assert.equal(march.weekLabel, "1\u20137 March");
    assert.ok(march.crops.length > 10);
    assert.equal(march.crops.some((crop) => crop.crop === "Rocket"), true);

    const november = buildSeasonView(plan, new Date("2027-11-10T15:00:00Z"));
    assert.equal(november.weekLabel, "8\u201314 November");
    assert.ok(november.crops.length > 10);
  });
});
