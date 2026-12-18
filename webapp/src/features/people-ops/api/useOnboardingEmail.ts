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

// One new joiner's onboarding email, as the People App would send it — the
// preview on New Joiners. Nothing is asked for until a joiner is picked. A 404
// means the joiner has no onboarding email (no template for their country and
// employment type); like a 403, it is not retried.

import { useQuery } from "@tanstack/react-query";
import { useAsgardeo } from "@asgardeo/react";
import { authedGet } from "@api/http";
import { httpRetry } from "@api/errors";
import { useAccessToken } from "@hooks/useAccessToken";
import { foldIdentityError, useAsgardeoSub } from "@hooks/useAsgardeoSub";
import { peopleBackendUrl, peopleServiceUrls } from "@config/apiConfig";
import type { OnboardingEmail } from "./peopleOpsTypes";

export const ONBOARDING_EMAIL_KEY = ["people-ops", "onboarding-email"] as const;

export function useOnboardingEmail(candidateVacancyId: number | null) {
  const { isSignedIn } = useAsgardeo();
  const getAccessToken = useAccessToken();
  const { state: subState, retry: retryIdentity } = useAsgardeoSub();
  const userSub = subState.status === "ready" ? subState.sub : undefined;

  const query = useQuery<OnboardingEmail>({
    queryKey: [...ONBOARDING_EMAIL_KEY, userSub, candidateVacancyId],
    enabled: isSignedIn && Boolean(peopleBackendUrl) && Boolean(userSub) && candidateVacancyId !== null,
    queryFn: async () => {
      // refetch() runs even while disabled.
      if (candidateVacancyId === null) throw new Error("No new joiner picked.");
      const url = peopleServiceUrls.newJoinerOnboardingEmail(candidateVacancyId);
      const email = await authedGet<OnboardingEmail>(url, await getAccessToken());
      if (!email) throw new Error("The People App sent back no onboarding email.");
      return email;
    },
    // The template and its files can change at any time: open it fresh.
    staleTime: 0,
    retry: httpRetry,
  });
  return foldIdentityError(query, subState, retryIdentity);
}
