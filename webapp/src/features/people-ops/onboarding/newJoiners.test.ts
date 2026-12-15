// Copyright (c) 2026 WSO2 LLC. (https://www.wso2.com).
//
// WSO2 LLC. licenses this file to you under the Apache License,
// Version 2.0 (the "License"); you may not use this file except
// in compliance with the License.
// You may obtain a copy of the License at
//
// http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing,
// software distributed under the License is distributed on an
// "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
// KIND, either express or implied.  See the License for the
// specific language governing permissions and limitations
// under the License.

// Which new joiners the page lists, and in what order: the rules the spec
// (docs/specs/new-joiners.md) sets for search, "Upcoming starts only" and sort.

import { describe, expect, it, vi } from "vitest";
import type { NewJoiner } from "../api/peopleOpsTypes";
import {
  defaultStartFrom,
  isDefaultStartRange,
  newJoinersQueryString,
  startRangeFor,
  visibleNewJoiners,
} from "./newJoiners";

// "30 days ago" is pinned; turning a picked date into yyyy-MM-dd stays real.
vi.mock("@utils/localDate", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@utils/localDate")>()),
  localIsoDateOffset: () => "2026-11-14",
}));

const today = "2026-12-14";

function joiner(overrides: Partial<NewJoiner>): NewJoiner {
  return {
    offerId: 1,
    firstName: "Jane",
    lastName: "Doe",
    personalEmail: "jane@example.com",
    position: "Software Engineer",
    offerType: "General",
    offerCountry: "LK",
    offerLocation: "Colombo",
    startDate: "2027-01-05",
    acceptedOn: "2026-12-10",
    ...overrides,
  };
}

describe("visibleNewJoiners", () => {
  it("keeps starts from today on while Upcoming is on", () => {
    const rows = ["2026-12-13", "2026-12-14", "2027-01-05", null].map((startDate, i) =>
      joiner({ offerId: i, startDate }),
    );
    expect(visibleNewJoiners(rows, { search: "", upcomingOnly: true, today }).map((r) => r.startDate)).toEqual([
      "2026-12-14",
      "2027-01-05",
    ]);
  });

  it("lists a missing start date last when Upcoming is off", () => {
    const rows = [null, "2026-12-13", "2027-01-05"].map((startDate, i) => joiner({ offerId: i, startDate }));
    expect(visibleNewJoiners(rows, { search: "", upcomingOnly: false, today }).map((r) => r.startDate)).toEqual([
      "2027-01-05",
      "2026-12-13",
      null,
    ]);
  });

  it("breaks a tie on start date by name", () => {
    const rows = [joiner({ offerId: 1, firstName: "Zoe" }), joiner({ offerId: 2, firstName: "Amal" })];
    expect(visibleNewJoiners(rows, { search: "", upcomingOnly: true, today }).map((r) => r.firstName)).toEqual([
      "Amal",
      "Zoe",
    ]);
  });

  it("searches name, personal email and position", () => {
    const rows = [
      joiner({ offerId: 1 }),
      joiner({
        offerId: 2,
        firstName: "Ravi",
        lastName: "Kumar",
        personalEmail: "ravi@example.com",
        position: "Accountant",
      }),
    ];
    const ids = (search: string) =>
      visibleNewJoiners(rows, { search, upcomingOnly: false, today }).map((r) => r.offerId);
    expect(ids("jane doe")).toEqual([1]);
    expect(ids("ravi@")).toEqual([2]);
    expect(ids("accountant")).toEqual([2]);
  });

  it("matches ignoring case, accents' case and surrounding spaces", () => {
    const rows = [joiner({ firstName: "José", position: "Software Engineer" })];
    const count = (search: string) => visibleNewJoiners(rows, { search, upcomingOnly: false, today }).length;
    expect(count("  ENGINEER ")).toBe(1);
    expect(count("JOSÉ")).toBe(1);
  });

  it("matches a search typed without accents", () => {
    // HR often types names without accents; the ATS's own search (a *_ci
    // collation) ignores them too. Decomposed (NFD) names must match as well.
    const rows = [
      joiner({ offerId: 1, firstName: "José" }),
      joiner({ offerId: 2, firstName: "Joa\u0303o" }), // João, decomposed
    ];
    const ids = (search: string) =>
      visibleNewJoiners(rows, { search, upcomingOnly: false, today }).map((r) => r.offerId);
    expect(ids("jose")).toEqual([1]);
    expect(ids("joao")).toEqual([2]);
    expect(ids("João")).toEqual([2]);
  });

  it("matches across repeated spaces in a name or a search", () => {
    const rows = [joiner({ firstName: "Mary  Ann" })];
    const count = (search: string) => visibleNewJoiners(rows, { search, upcomingOnly: false, today }).length;
    expect(count("mary ann doe")).toBe(1);
    expect(count("mary   ann")).toBe(1);
  });

  it("returns everything for an empty or blank search", () => {
    expect(visibleNewJoiners([joiner({})], { search: "   ", upcomingOnly: false, today })).toHaveLength(1);
  });

  it("leaves the list it was given untouched", () => {
    const rows = [joiner({ offerId: 1, firstName: "Zoe" }), joiner({ offerId: 2, firstName: "Amal" })];
    visibleNewJoiners(rows, { search: "", upcomingOnly: true, today });
    expect(rows.map((r) => r.offerId)).toEqual([1, 2]);
  });
});

describe("startRangeFor", () => {
  it("reads each picked date as the viewer's calendar day", () => {
    // 17:00 in the suite's Los Angeles zone is already the next day in UTC.
    expect(startRangeFor(new Date(2026, 10, 14, 17), new Date(2027, 0, 31, 17))).toEqual({
      from: "2026-11-14",
      to: "2027-01-31",
    });
  });
  it("leaves an empty side open", () => {
    expect(startRangeFor(null, null)).toEqual({ from: null, to: null });
    expect(startRangeFor(new Date(2026, 10, 14), null)).toEqual({ from: "2026-11-14", to: null });
    expect(startRangeFor(null, new Date(2027, 0, 31))).toEqual({ from: null, to: "2027-01-31" });
  });
  it("allows the same day on both sides", () => {
    expect(startRangeFor(new Date(2026, 11, 1), new Date(2026, 11, 1))).toEqual({ from: "2026-12-01", to: "2026-12-01" });
  });
  it("loads nothing while to is before from", () => {
    expect(startRangeFor(new Date(2026, 11, 1), new Date(2026, 10, 30))).toBeNull();
  });
  it("loads nothing while a date is half typed", () => {
    expect(startRangeFor(new Date(Number.NaN), null)).toBeNull();
    expect(startRangeFor(null, new Date(Number.NaN))).toBeNull();
  });
  it("loads nothing while a year is still being typed", () => {
    const yearTwo = new Date(2026, 10, 14);
    yearTwo.setFullYear(2);
    expect(startRangeFor(yearTwo, null)).toBeNull();
    expect(startRangeFor(null, new Date(2100, 0, 1))).toBeNull();
    expect(startRangeFor(new Date(1900, 0, 1), new Date(2099, 11, 31))).toEqual({ from: "1900-01-01", to: "2099-12-31" });
  });
});

describe("newJoinersQueryString", () => {
  it("sends only the dates given", () => {
    expect(newJoinersQueryString({ from: null, to: null })).toBe("");
    expect(newJoinersQueryString({ from: "2026-11-14", to: null })).toBe("?startFrom=2026-11-14");
    expect(newJoinersQueryString({ from: null, to: "2027-01-31" })).toBe("?startTo=2027-01-31");
    expect(newJoinersQueryString({ from: "2026-11-14", to: "2027-01-31" })).toBe("?startFrom=2026-11-14&startTo=2027-01-31");
  });
});

describe("the on-load dates", () => {
  it("open 30 days back, at the start of that day", () => {
    const from = defaultStartFrom();
    expect([from.getFullYear(), from.getMonth(), from.getDate(), from.getHours()]).toEqual([2026, 10, 14, 0]);
  });
  it("are told apart from any other dates", () => {
    expect(isDefaultStartRange(new Date(2026, 10, 14), null)).toBe(true);
    expect(isDefaultStartRange(new Date(2026, 10, 14), new Date(2027, 0, 31))).toBe(false);
    expect(isDefaultStartRange(new Date(2026, 10, 13), null)).toBe(false);
    expect(isDefaultStartRange(null, null)).toBe(false);
    expect(isDefaultStartRange(new Date(Number.NaN), null)).toBe(false);
  });
});
