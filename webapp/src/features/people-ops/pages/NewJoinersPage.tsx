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

import { useMemo, useState } from "react";
import {
  Box,
  Checkbox,
  CircularProgress,
  FormControlLabel,
  IconButton,
  InputAdornment,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Typography,
} from "@wso2/oxygen-ui";
import { InboxIcon, SearchIcon, XIcon } from "@wso2/oxygen-ui-icons-react";
import ErrorNotice from "@components/error-notice/ErrorNotice";
import { localIsoDate } from "@utils/localDate";
import PeopleOpsShell from "../components/PeopleOpsShell";
import { lastRealPage } from "../components/paging";
import { useNewJoiners } from "../api/useNewJoiners";
import { NEW_JOINERS_PAGE_SIZE, newJoinerName, visibleNewJoiners } from "../onboarding/newJoiners";

// New Joiners: everyone whose latest ATS offer is accepted, so People Ops can
// start onboarding them (docs/specs/new-joiners.md). Read only for now; the
// onboarding documents email builds on this list later. Admin only, as the
// People App backend has it.
//
// The whole list arrives in one request, so search, "Upcoming starts only",
// sorting and paging happen in the browser (onboarding/newJoiners.ts).

const COLUMNS = [
  "Candidate",
  "Personal email",
  "Position",
  "Type",
  "Country",
  "Location",
  "Start date",
  "Accepted on",
] as const;

const SHOW_PAST = "Turn off “Upcoming starts only” to see past starts.";

const orDash = (value: string | null) => (value && value.trim() ? value : "—");

export default function NewJoinersPage() {
  return (
    <PeopleOpsShell access="admin" title="New Joiners" subtitle="Everyone who has accepted an offer in the ATS.">
      <NewJoinersList />
    </PeopleOpsShell>
  );
}

function NewJoinersList() {
  const joiners = useNewJoiners();
  const [search, setSearch] = useState("");
  const [upcomingOnly, setUpcomingOnly] = useState(true);
  // The page belongs to one search + filter. Any change to either starts again
  // from the first page — even one back to a view seen before, so the stored
  // page is reset on the change itself, not just left behind under an old key.
  const viewKey = `${upcomingOnly}|${search}`;
  const [paging, setPaging] = useState({ key: viewKey, page: 0 });
  const changeView = (next: { search?: string; upcomingOnly?: boolean }) => {
    const nextSearch = next.search ?? search;
    const nextUpcoming = next.upcomingOnly ?? upcomingOnly;
    setSearch(nextSearch);
    setUpcomingOnly(nextUpcoming);
    setPaging({ key: `${nextUpcoming}|${nextSearch}`, page: 0 });
  };

  const all = joiners.data;
  const rows = useMemo(
    () => visibleNewJoiners(all ?? [], { search, upcomingOnly, today: localIsoDate() }),
    [all, search, upcomingOnly],
  );
  const page = lastRealPage(paging.key === viewKey ? paging.page : 0, rows.length, NEW_JOINERS_PAGE_SIZE);
  const pageRows = rows.slice(page * NEW_JOINERS_PAGE_SIZE, (page + 1) * NEW_JOINERS_PAGE_SIZE);

  if (joiners.isError) {
    return (
      <ErrorNotice error={joiners.error} onRetry={() => void joiners.refetch()}>
        Couldn't load new joiners.
      </ErrorNotice>
    );
  }

  return (
    <Box>
      <Box sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 1.5, mb: 1.5 }}>
        <TextField
          size="small"
          value={search}
          onChange={(e) => changeView({ search: e.target.value })}
          placeholder="Search name, email or position"
          sx={{ flex: "1 1 240px", maxWidth: 340 }}
          slotProps={{
            htmlInput: { "aria-label": "Search name, email or position" },
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon size={16} />
                </InputAdornment>
              ),
              endAdornment: search ? (
                <InputAdornment position="end">
                  <IconButton size="small" aria-label="Clear search" onClick={() => changeView({ search: "" })}>
                    <XIcon size={14} />
                  </IconButton>
                </InputAdornment>
              ) : null,
            },
          }}
        />
        <FormControlLabel
          control={<Checkbox checked={upcomingOnly} onChange={(e) => changeView({ upcomingOnly: e.target.checked })} />}
          label="Upcoming starts only"
        />
      </Box>

      {joiners.isPending ? (
        <Stack direction="row" spacing={1.25} sx={{ alignItems: "center", py: 2 }}>
          <CircularProgress size={16} aria-label="Loading new joiners" />
          <Typography variant="body2" color="text.secondary">
            Loading new joiners…
          </Typography>
        </Stack>
      ) : (
        <>
          <TableContainer sx={{ border: 1, borderColor: "divider", borderRadius: 1, bgcolor: "background.paper" }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  {COLUMNS.map((column) => (
                    <TableCell key={column} sx={{ fontWeight: 700, whiteSpace: "nowrap" }}>
                      {column}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={COLUMNS.length} sx={{ borderBottom: 0 }}>
                      <EmptyState hasAny={(all?.length ?? 0) > 0} searching={search.trim() !== ""} upcomingOnly={upcomingOnly} />
                    </TableCell>
                  </TableRow>
                ) : (
                  pageRows.map((joiner) => (
                    <TableRow key={joiner.offerId} hover>
                      <TableCell sx={{ fontWeight: 500 }}>{orDash(newJoinerName(joiner))}</TableCell>
                      <TableCell>{orDash(joiner.personalEmail)}</TableCell>
                      <TableCell>{orDash(joiner.position)}</TableCell>
                      <TableCell>{orDash(joiner.offerType)}</TableCell>
                      <TableCell>{orDash(joiner.offerCountry)}</TableCell>
                      <TableCell>{orDash(joiner.offerLocation)}</TableCell>
                      <TableCell sx={{ whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
                        {orDash(joiner.startDate)}
                      </TableCell>
                      <TableCell sx={{ whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
                        {orDash(joiner.acceptedOn)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
          {rows.length > 0 && (
            <TablePagination
              component="div"
              count={rows.length}
              page={page}
              rowsPerPage={NEW_JOINERS_PAGE_SIZE}
              rowsPerPageOptions={[NEW_JOINERS_PAGE_SIZE]}
              onPageChange={(_, next) => setPaging({ key: viewKey, page: next })}
            />
          )}
        </>
      )}
    </Box>
  );
}

// "Nobody yet" and "your search or filter hid everyone" need different fixes,
// so they read differently.
function EmptyState({
  hasAny,
  searching,
  upcomingOnly,
}: {
  hasAny: boolean;
  searching: boolean;
  upcomingOnly: boolean;
}) {
  const message = !hasAny
    ? "No one has accepted an offer yet."
    : `${searching ? "No new joiners match your search." : "No upcoming starts."}${upcomingOnly ? ` ${SHOW_PAST}` : ""}`;
  return (
    <Box
      sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 1, py: 5, color: "text.disabled" }}
    >
      <InboxIcon size={32} />
      <Typography variant="body2">{message}</Typography>
    </Box>
  );
}
