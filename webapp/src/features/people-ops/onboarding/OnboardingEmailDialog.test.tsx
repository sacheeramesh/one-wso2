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

// The onboarding email preview: what the new joiner would get, exactly as the
// People App builds it, with nothing saved or sent.

import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "@api/http";
import type { NewJoiner, OnboardingEmail } from "../api/peopleOpsTypes";

const state = vi.hoisted(() => ({
  data: undefined as unknown,
  isPending: false,
  isError: false,
  error: null as unknown,
  refetch: vi.fn(),
  asked: [] as unknown[],
}));
vi.mock("../api/useOnboardingEmail", () => ({
  useOnboardingEmail: (id: unknown) => {
    state.asked.push(id);
    return state;
  },
}));

const { default: OnboardingEmailDialog } = await import("./OnboardingEmailDialog");

const JOINER = {
  offerId: 7,
  candidateVacancyId: 42,
  firstName: "Jane",
  lastName: "Doe",
  personalEmail: "jane@example.com",
  position: "Software Engineer",
  offerType: "General",
  employmentType: "Permanent",
  offerCountry: "LK",
  offerLocation: "Colombo",
  startDate: "2027-01-05",
  acceptedOn: "2026-12-10",
} satisfies NewJoiner;

const EMAIL: OnboardingEmail = {
  candidateVacancyId: 42,
  to: "jane@example.com",
  cc: ["offers@example.com", "hr@example.com"],
  subject: "Welcome Aboard - Jane Doe",
  body: "<p>Dear Jane,</p>",
  attachments: [
    { name: "HR profiles template.docx", size: 979 },
    { name: "New Joinee Information.xlsx", size: 1637 },
  ],
};

function notFound(message: string) {
  return new HttpError("https://people.test/new-joiners/42/onboarding-email", 404, JSON.stringify({ message }));
}

const dialog = () => screen.getByRole("dialog");
// A labelled field in the email's header: its <dt> names the <dd> after it.
const header = (label: string) => within(dialog()).getByText(label, { selector: "dt" }).nextElementSibling;

describe("OnboardingEmailDialog", () => {
  beforeEach(() => {
    Object.assign(state, { data: undefined, isPending: false, isError: false, error: null, refetch: vi.fn(), asked: [] });
  });

  it("asks for the joiner's onboarding email and names them", () => {
    state.data = EMAIL;
    render(<OnboardingEmailDialog joiner={JOINER} onClose={vi.fn()} />);
    expect(state.asked).toContain(42);
    expect(within(dialog()).getByRole("heading", { name: /Onboarding email/ })).toBeInTheDocument();
    expect(within(dialog()).getByText("Jane Doe")).toBeInTheDocument();
  });

  it("shows who it goes to, who is copied and the subject", () => {
    state.data = EMAIL;
    render(<OnboardingEmailDialog joiner={JOINER} onClose={vi.fn()} />);
    expect(header("To")).toHaveTextContent("jane@example.com");
    expect(header("Cc")).toHaveTextContent("offers@example.com, hr@example.com");
    expect(header("Subject")).toHaveTextContent("Welcome Aboard - Jane Doe");
  });

  it("lists each attachment with its size", () => {
    state.data = EMAIL;
    render(<OnboardingEmailDialog joiner={JOINER} onClose={vi.fn()} />);
    const files = within(dialog()).getByRole("list", { name: "Attachments" });
    expect(within(files).getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "HR profiles template.docx979 B",
      "New Joinee Information.xlsx1.6 KB",
    ]);
  });

  it("shows the email in a frame that can run nothing", () => {
    // The body is template HTML: it must render, but never run scripts, reach
    // this app's origin or navigate it.
    state.data = EMAIL;
    render(<OnboardingEmailDialog joiner={JOINER} onClose={vi.fn()} />);
    const frame = within(dialog()).getByTitle("Onboarding email preview");
    expect(frame.tagName).toBe("IFRAME");
    expect(frame).toHaveAttribute("sandbox", "");
    expect(frame).toHaveAttribute("srcdoc", "<p>Dear Jane,</p>");
  });

  it("says so when there is no one to send it to", () => {
    state.data = { ...EMAIL, to: "" };
    render(<OnboardingEmailDialog joiner={JOINER} onClose={vi.fn()} />);
    expect(header("To")).toHaveTextContent("No personal email in the ATS");
  });

  it("says so when the folder has no files and no one is copied", () => {
    state.data = { ...EMAIL, cc: [], attachments: [] };
    render(<OnboardingEmailDialog joiner={JOINER} onClose={vi.fn()} />);
    expect(header("Cc")).toHaveTextContent("—");
    expect(within(dialog()).getByText("No files to attach.")).toBeInTheDocument();
  });

  it("explains why a joiner has no onboarding email, with nothing to retry", () => {
    state.isError = true;
    state.error = notFound("There's no onboarding email for BR Internship offers yet.");
    render(<OnboardingEmailDialog joiner={JOINER} onClose={vi.fn()} />);
    expect(within(dialog()).getByText("There's no onboarding email for BR Internship offers yet.")).toBeInTheDocument();
    expect(within(dialog()).queryByRole("button", { name: "Retry" })).not.toBeInTheDocument();
    expect(within(dialog()).queryByTitle("Onboarding email preview")).not.toBeInTheDocument();
  });

  it("offers a retry when loading fails for another reason", async () => {
    state.isError = true;
    state.error = new HttpError("https://people.test/x", 500, JSON.stringify({ message: "Error reading the onboarding email's attachments" }));
    render(<OnboardingEmailDialog joiner={JOINER} onClose={vi.fn()} />);
    expect(within(dialog()).getByText(/Couldn't load the onboarding email\./)).toHaveTextContent(
      "Couldn't load the onboarding email. Error reading the onboarding email's attachments",
    );
    await userEvent.click(within(dialog()).getByRole("button", { name: "Retry" }));
    expect(state.refetch).toHaveBeenCalled();
  });

  it("shows that it is loading", () => {
    state.isPending = true;
    render(<OnboardingEmailDialog joiner={JOINER} onClose={vi.fn()} />);
    expect(within(dialog()).getByLabelText("Loading the onboarding email")).toBeInTheDocument();
  });

  it("closes", async () => {
    state.data = EMAIL;
    const onClose = vi.fn();
    render(<OnboardingEmailDialog joiner={JOINER} onClose={onClose} />);
    await userEvent.click(within(dialog()).getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("is closed while no joiner is picked", () => {
    render(<OnboardingEmailDialog joiner={null} onClose={vi.fn()} />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(state.asked.every((id) => id === null)).toBe(true);
  });
});
