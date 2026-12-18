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

// A new joiner's onboarding email preview: asked for only once a joiner is
// picked, and from that joiner's own address.

import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("@asgardeo/react", () => ({ useAsgardeo: () => ({ isSignedIn: true }) }));
vi.mock("@hooks/useAsgardeoSub", () => ({
  useAsgardeoSub: () => ({ state: { status: "ready", sub: "u1" }, retry: vi.fn() }),
  foldIdentityError: (query: unknown) => query,
}));
vi.mock("@hooks/useAccessToken", () => ({ useAccessToken: () => async () => "tok" }));
vi.mock("@api/http", async (orig) => ({ ...(await orig<typeof import("@api/http")>()), authedGet: mocks.get }));
vi.mock("@config/apiConfig", () => ({
  peopleBackendUrl: "https://people.test",
  peopleServiceUrls: {
    newJoinerOnboardingEmail: (id: number) => `https://people.test/new-joiners/${id}/onboarding-email`,
  },
}));

const { useOnboardingEmail } = await import("./useOnboardingEmail");

const EMAIL = { candidateVacancyId: 42, to: "jane@example.com", cc: [], subject: "Hi", body: "<p>Hi</p>", attachments: [] };

function render(candidateVacancyId: number | null) {
  const client = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useOnboardingEmail(candidateVacancyId), { wrapper });
}

beforeEach(() => {
  mocks.get.mockReset();
  mocks.get.mockResolvedValue(EMAIL);
});

describe("useOnboardingEmail", () => {
  it("asks for the picked joiner's onboarding email", async () => {
    const { result } = render(42);
    await waitFor(() => expect(result.current.data).toEqual(EMAIL));
    expect(mocks.get).toHaveBeenCalledWith("https://people.test/new-joiners/42/onboarding-email", "tok");
  });

  it("asks for nothing until a joiner is picked", async () => {
    const { result } = render(null);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(mocks.get).not.toHaveBeenCalled();
    expect(result.current.data).toBeUndefined();
  });
});
