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

import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const DECEMBER = new Date(2026, 11, 9, 12, 0);
const JANUARY = new Date(2027, 0, 1, 12, 0);

// The config switch is read once at module load, so each case imports the
// lockup fresh against its own window.config and date.
async function renderLockup(
  config: Record<string, unknown> = { ONE_WSO2_SEASONAL_EFFECTS: true },
  now: Date = DECEMBER,
) {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(now);
  vi.resetModules();
  (window as unknown as { config?: Record<string, unknown> }).config = config;
  const { default: BrandLockup } = await import("./BrandLockup");
  const prefs = await import("@components/seasonal/seasonalPreference");
  render(<BrandLockup />);
  return prefs;
}

afterEach(() => {
  vi.useRealTimers();
  localStorage.clear();
  delete (window as unknown as { config?: unknown }).config;
});

describe("BrandLockup's Santa hat", () => {
  it("wears the hat in December when the deployment has switched it on", async () => {
    await renderLockup();
    expect(screen.getByTestId("brand-santa-hat")).toBeInTheDocument();
    expect(screen.getByText("One")).toBeInTheDocument();
  });

  it("takes the hat off when the person switches seasonal effects off, and back on", async () => {
    const { setSeasonalOn } = await renderLockup();

    act(() => setSeasonalOn(false));
    expect(screen.queryByTestId("brand-santa-hat")).not.toBeInTheDocument();

    act(() => setSeasonalOn(true));
    expect(screen.getByTestId("brand-santa-hat")).toBeInTheDocument();
  });

  it("has no hat outside December", async () => {
    await renderLockup(undefined, JANUARY);
    expect(screen.queryByTestId("brand-santa-hat")).not.toBeInTheDocument();
  });

  it("has no hat when the deployment has not switched seasonal effects on", async () => {
    await renderLockup({});
    expect(screen.queryByTestId("brand-santa-hat")).not.toBeInTheDocument();
  });
});
