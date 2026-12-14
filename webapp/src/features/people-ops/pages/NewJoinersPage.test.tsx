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

// New Joiners: everyone who accepted an ATS offer, as the spec
// (docs/specs/new-joiners.md) lays the page out. The list rules are the real
// ones; only the request and today's date are faked.

import type { ReactNode } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "@api/http";
import type { NewJoiner } from "../api/peopleOpsTypes";

const state = vi.hoisted(() => ({
  data: [] as unknown[] | undefined,
  isPending: false,
  isError: false,
  error: null as unknown,
  refetch: vi.fn(),
}));
vi.mock("../api/useNewJoiners", () => ({ useNewJoiners: () => state }));
vi.mock("../components/PeopleOpsShell", () => ({
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock("@utils/localDate", () => ({ localIsoDate: () => "2026-12-14" }));

const { default: NewJoinersPage } = await import("./NewJoinersPage");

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

const SEARCH = "Search name, email or position";

describe("NewJoinersPage", () => {
  beforeEach(() => {
    Object.assign(state, { data: [], isPending: false, isError: false, error: null, refetch: vi.fn() });
  });

  it("lists each new joiner under the eight columns, with — for an empty value", () => {
    state.data = [joiner({ offerCountry: null, offerLocation: null })];
    render(<NewJoinersPage />);
    for (const header of [
      "Candidate",
      "Personal email",
      "Position",
      "Type",
      "Country",
      "Location",
      "Start date",
      "Accepted on",
    ]) {
      expect(screen.getByRole("columnheader", { name: header })).toBeInTheDocument();
    }
    const row = screen.getByRole("row", { name: /Jane Doe/ });
    expect(within(row).getByText("jane@example.com")).toBeInTheDocument();
    expect(within(row).getByText("2027-01-05")).toBeInTheDocument();
    expect(within(row).getAllByText("—")).toHaveLength(2);
  });

  it("hides past starts until Upcoming starts only is turned off", async () => {
    state.data = [
      joiner({ offerId: 1, firstName: "Past", startDate: "2026-12-01" }),
      joiner({ offerId: 2, firstName: "Next" }),
    ];
    render(<NewJoinersPage />);
    expect(screen.getByText("Next Doe")).toBeInTheDocument();
    expect(screen.queryByText("Past Doe")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("checkbox", { name: "Upcoming starts only" }));
    expect(screen.getByText("Past Doe")).toBeInTheDocument();
  });

  it("shows a named spinner while loading", () => {
    Object.assign(state, { data: undefined, isPending: true });
    render(<NewJoinersPage />);
    expect(screen.getByLabelText("Loading new joiners")).toBeInTheDocument();
    expect(screen.queryByText("No one has accepted an offer yet.")).not.toBeInTheDocument();
  });

  it("shows the server's message with Retry when the list fails, never an empty list", async () => {
    Object.assign(state, {
      data: undefined,
      isError: true,
      error: new HttpError("/new-joiners", 500, JSON.stringify({ message: "Error getting new joiners" })),
    });
    render(<NewJoinersPage />);
    expect(screen.getByText(/Error getting new joiners/)).toBeInTheDocument();
    expect(screen.queryByText("No one has accepted an offer yet.")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /retry/i }));
    expect(state.refetch).toHaveBeenCalled();
  });

  it("says so when no one has accepted yet", () => {
    state.data = [];
    render(<NewJoinersPage />);
    expect(screen.getByText("No one has accepted an offer yet.")).toBeInTheDocument();
  });

  it("says no upcoming starts, and how to see past ones, when the filter hides everyone", () => {
    state.data = [joiner({ startDate: "2026-12-01" })];
    render(<NewJoinersPage />);
    expect(screen.getByText(/No upcoming starts\./)).toBeInTheDocument();
    expect(screen.getByText(/Turn off “Upcoming starts only” to see past starts\./)).toBeInTheDocument();
  });

  it("says nothing matches a search that hides everyone", async () => {
    state.data = [joiner({})];
    render(<NewJoinersPage />);
    await userEvent.type(screen.getByPlaceholderText(SEARCH), "nobody");
    expect(screen.getByText(/No new joiners match your search\./)).toBeInTheDocument();
  });

  it("goes back to the first page when the filter is turned off and on again", async () => {
    // The spec: changing the search or the filter goes back to the first page,
    // even when the change returns to a view seen before.
    state.data = Array.from({ length: 60 }, (_, i) =>
      joiner({ offerId: i, firstName: `Person${String(i).padStart(2, "0")}`, startDate: "2027-01-05" }),
    );
    render(<NewJoinersPage />);
    await userEvent.click(screen.getByRole("button", { name: /next page/i }));
    expect(screen.getByText("Person25 Doe")).toBeInTheDocument();
    const upcoming = screen.getByRole("checkbox", { name: "Upcoming starts only" });
    await userEvent.click(upcoming);
    await userEvent.click(upcoming);
    expect(screen.getByText("Person00 Doe")).toBeInTheDocument();
    expect(screen.queryByText("Person25 Doe")).not.toBeInTheDocument();
  });

  it("goes back to the first page when the search changes", async () => {
    // 60 rows: a search that keeps all 60 still has a page 2, so only a reset shows Person00.
    state.data = Array.from({ length: 60 }, (_, i) =>
      joiner({ offerId: i, firstName: `Person${String(i).padStart(2, "0")}`, startDate: "2027-01-05" }),
    );
    render(<NewJoinersPage />);
    expect(screen.getAllByRole("row")).toHaveLength(26); // header + 25
    await userEvent.click(screen.getByRole("button", { name: /next page/i }));
    expect(screen.getByText("Person25 Doe")).toBeInTheDocument();
    await userEvent.type(screen.getByPlaceholderText(SEARCH), "Person");
    expect(screen.getByText("Person00 Doe")).toBeInTheDocument();
    expect(screen.queryByText("Person25 Doe")).not.toBeInTheDocument();
  });
});
