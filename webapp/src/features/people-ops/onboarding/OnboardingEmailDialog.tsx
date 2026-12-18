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

// A new joiner's onboarding email, exactly as the People App would send it:
// who it goes to, who is copied, the subject, the files it attaches and the
// email itself. A preview only — nothing is saved or sent from here yet.
//
// The body is the template's HTML, so it is shown in a frame with every
// sandbox restriction on: it renders, but can't run scripts, reach this app's
// origin or navigate it.

import { useState, type ReactNode } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Typography,
} from "@wso2/oxygen-ui";
import { PaperclipIcon } from "@wso2/oxygen-ui-icons-react";
import { HttpError } from "@api/http";
import { serverMessage } from "@api/errors";
import ErrorNotice from "@components/error-notice/ErrorNotice";
import { dialogPaperSx } from "@components/confirmation-dialog/dialogPaperSx";
import { useOnboardingEmail } from "../api/useOnboardingEmail";
import type { NewJoiner, OnboardingEmail } from "../api/peopleOpsTypes";
import { newJoinerName } from "./newJoiners";
import { fileSize } from "./onboardingEmail";

const NO_EMAIL = "This new joiner has no onboarding email.";

export default function OnboardingEmailDialog({
  joiner,
  onClose,
}: {
  /** Whose onboarding email to show; null keeps the dialog closed. */
  joiner: NewJoiner | null;
  onClose: () => void;
}) {
  // Keep showing the last joiner while the dialog fades out.
  const [last, setLast] = useState(joiner);
  if (joiner !== null && joiner !== last) setLast(joiner);
  const shown = joiner ?? last;
  const email = useOnboardingEmail(shown?.candidateVacancyId ?? null);

  let content: ReactNode;
  if (email.isError) {
    content =
      email.error instanceof HttpError && email.error.status === 404 ? (
        <Alert severity="info">{serverMessage(email.error) ?? NO_EMAIL}</Alert>
      ) : (
        <ErrorNotice error={email.error} onRetry={() => void email.refetch()}>
          Couldn't load the onboarding email.
        </ErrorNotice>
      );
  } else if (email.isPending || !email.data) {
    content = (
      <Stack direction="row" spacing={1.25} sx={{ alignItems: "center", py: 2 }}>
        <CircularProgress size={16} aria-label="Loading the onboarding email" />
        <Typography variant="body2" color="text.secondary">
          Loading the onboarding email…
        </Typography>
      </Stack>
    );
  } else {
    content = <EmailPreview email={email.data} />;
  }

  return (
    <Dialog open={joiner !== null} onClose={onClose} fullWidth maxWidth="md" slotProps={{ paper: { sx: dialogPaperSx } }}>
      <DialogTitle>
        Onboarding email
        {shown && (
          <Typography component="span" variant="body2" color="text.secondary" sx={{ display: "block" }}>
            {newJoinerName(shown) || "—"}
          </Typography>
        )}
      </DialogTitle>
      <DialogContent dividers>{content}</DialogContent>
      <DialogActions sx={{ justifyContent: "space-between" }}>
        <Typography variant="caption" color="text.secondary" sx={{ pl: 1 }}>
          Preview only. Nothing is saved or sent.
        </Typography>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}

function EmailPreview({ email }: { email: OnboardingEmail }) {
  return (
    <Stack spacing={2}>
      <Box
        component="dl"
        sx={{ display: "grid", gridTemplateColumns: "max-content 1fr", columnGap: 2, rowGap: 0.75, m: 0, fontSize: 14 }}
      >
        <Field label="To">
          {email.to || (
            <Box component="span" sx={{ color: "warning.main" }}>
              No personal email in the ATS, so this email can't be sent yet.
            </Box>
          )}
        </Field>
        <Field label="Cc">{email.cc.length > 0 ? email.cc.join(", ") : "—"}</Field>
        <Field label="Subject">
          <Box component="span" sx={{ fontWeight: 600 }}>
            {email.subject}
          </Box>
        </Field>
      </Box>

      <Box>
        <Typography variant="subtitle2" sx={{ mb: 0.75 }}>
          Attachments
        </Typography>
        {email.attachments.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            No files to attach.
          </Typography>
        ) : (
          <Box
            component="ul"
            role="list"
            aria-label="Attachments"
            sx={{ listStyle: "none", p: 0, m: 0, display: "flex", flexWrap: "wrap", gap: 1 }}
          >
            {email.attachments.map((file) => (
              <Box
                component="li"
                key={file.name}
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 0.75,
                  px: 1.25,
                  py: 0.5,
                  border: 1,
                  borderColor: "divider",
                  borderRadius: 1,
                  fontSize: 13,
                }}
              >
                <PaperclipIcon size={14} aria-hidden />
                <span>{file.name}</span>
                <Typography component="span" variant="caption" color="text.secondary">
                  {fileSize(file.size)}
                </Typography>
              </Box>
            ))}
          </Box>
        )}
      </Box>

      <Box
        component="iframe"
        title="Onboarding email preview"
        srcDoc={email.body}
        sandbox=""
        sx={{ width: "100%", height: 520, border: 1, borderColor: "divider", borderRadius: 1, bgcolor: "#fff" }}
      />
    </Stack>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <Box component="dt" sx={{ color: "text.secondary" }}>
        {label}
      </Box>
      <Box component="dd" sx={{ m: 0, overflowWrap: "anywhere" }}>
        {children}
      </Box>
    </>
  );
}
