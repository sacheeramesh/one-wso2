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

// Which new joiners the New Joiners page lists, and in what order. The whole
// list arrives in one request (it grows by one row per hire), so search,
// "Upcoming starts only" and sorting all happen here, in the browser.

import type { NewJoiner } from "../api/peopleOpsTypes";

export const NEW_JOINERS_PAGE_SIZE = 25;

export function newJoinerName(joiner: NewJoiner): string {
  return `${joiner.firstName} ${joiner.lastName}`.trim();
}

/**
 * Text as search compares it: accents dropped (so "jose" finds "José", in
 * either Unicode form), runs of spaces collapsed, ends trimmed, lower case.
 * The ATS's own search ignores accents and repeated spaces the same way.
 */
function searchFold(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLocaleLowerCase();
}

/**
 * The rows to show, in order. Search matches name, personal email and
 * position, ignoring case, accents and extra spaces. "Upcoming starts only" keeps
 * starts from `today` on (both are yyyy-MM-dd, so they compare as strings) and
 * drops rows with no start date. Sorted by start date — soonest first while
 * upcoming only, latest first otherwise — with no start date last and ties by
 * name. The input is never reordered.
 */
export function visibleNewJoiners(
  rows: NewJoiner[],
  view: { search: string; upcomingOnly: boolean; today: string },
): NewJoiner[] {
  const needle = searchFold(view.search);
  const matches = (joiner: NewJoiner) =>
    needle === "" ||
    [newJoinerName(joiner), joiner.personalEmail, joiner.position].some((text) =>
      searchFold(text).includes(needle),
    );
  const upcoming = (joiner: NewJoiner) => joiner.startDate !== null && joiner.startDate >= view.today;
  const direction = view.upcomingOnly ? 1 : -1;
  return rows
    .filter((joiner) => matches(joiner) && (!view.upcomingOnly || upcoming(joiner)))
    .sort((a, b) => {
      if (a.startDate !== b.startDate) {
        if (a.startDate === null) return 1;
        if (b.startDate === null) return -1;
        return a.startDate < b.startDate ? -direction : direction;
      }
      return newJoinerName(a).localeCompare(newJoinerName(b));
    });
}
