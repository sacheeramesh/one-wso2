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

import { describe, expect, it } from "vitest";
import type { NewJoiner } from "../api/peopleOpsTypes";
import { visibleNewJoiners } from "./newJoiners";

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
