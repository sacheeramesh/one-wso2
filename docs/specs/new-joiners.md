# New Joiners — functional specification

**Status:** draft, 2026-12-14. Not built.

**Issue:** pending. The Feature and Tasks are not filed yet.

**Repos:** the page is in One WSO2. The data comes from a new People App backend endpoint in
[people-ops-suite](https://github.com/wso2-open-operations/people-ops-suite) (`apps/people-app/backend`).

## Why

When a candidate accepts an offer in the ATS, People Ops start onboarding them. Today they learn
about it from the ATS's "Offer accepted" email. New Joiners gives them one list of everyone who has
accepted, inside One WSO2, next to the screens they use to create employees.

This is the first step of moving post-acceptance work out of the ATS and into the People App. The
next step, sending each new joiner the onboarding documents email for their hiring location, builds
on this list and is not covered here.

## In and out of scope

**In:** a read-only list of accepted offers, with search, an "upcoming starts" filter, sorting and
paging.

**Out, for later steps:**

- sending the onboarding documents email
- the per-location document lists
- picking a People App hiring location (`companies_allowed_locations`) for a new joiner
- turning a new joiner into an employee
- changing anything in the ATS
- the same screen in the People App webapp: One WSO2 only

## Where it lives

- **Menu:** People Ops ▸ Onboarding ▸ Single · Bulk · **New Joiners**.
- **Route:** `/people-ops/onboarding/new-joiners`.
- **Access:** admin only, the same as Single and Bulk. The rail item has `requires: ["admin"]`. The
  page uses `PeopleOpsShell access="admin"`, so the gate ladder (not configured, resolving, failed,
  denied) works as on the other People Ops pages. The backend re-checks the admin role.
- **No preview flag.** The page shows as soon as it is merged.

## Who is listed

One row per ATS application (`hris_candidate_vacancy`) when both of these hold:

- the application's status is `HIRED`
- its **latest** offer (the highest `offer_id` for that application) has `offer_status = 'ACCEPTED'`

This is the same "latest offer per hired application" rule the ATS uses for its own hired list
(`hiredOffersFromQuery` in `apps/ats/backend/modules/db/db_queries.bal`, digiops-hr). So a candidate
whose offer was resent appears once, with the latest offer. A candidate whose application moves
away from `HIRED` drops off the list.

## The screen

```
New Joiners
Everyone who has accepted an offer in the ATS.

[Search name, email or position]                        [✓] Upcoming starts only

Candidate   Personal email     Position            Type      Country  Location  Start date  Accepted on
Jane Doe    jane@example.com   Software Engineer   General   LK       Colombo   2027-01-05  2026-12-10
                                                                                  ◂ 1–25 of 40 ▸
```

### Columns

| Column | ATS source |
|---|---|
| Candidate | `hris_candidate.candidate_firstname` + `candidate_lastname` |
| Personal email | `hris_candidate.candidate_personal_email` |
| Position | `hris_vacancy.vacancy_title` |
| Type | `hris_offer.offer_type`: General, Secondment or Consultancy |
| Country | `hris_offer.offer_country`: the ATS code, as stored (for example `LK`) |
| Location | `hris_offer.offer_location`: free text from the offer |
| Start date | `hris_offer.offer_start_date` |
| Accepted on | the date of `hris_offer.offer_updated_on` |

An empty value shows as "—".

**Accepted on.** The ATS has no acceptance-date column. The acceptance is the last update an
accepted offer gets: every `UPDATE hris_offer` in the ATS is limited to `DRAFT`, `READY`, `VERIFIED`
or `SENT` offers, so nothing changes an `ACCEPTED` row afterwards. Its `offer_updated_on` is
therefore the moment it was accepted.

### Search, filter, sort and paging

All of these happen in the browser, on the full list the endpoint returns.

- **Search:** case-insensitive "contains" on the candidate's full name, personal email and position.
- **Upcoming starts only:** on by default. Keeps rows whose start date is today or later, comparing
  civil dates against today's date where the viewer is. A row with no start date is shown only when
  the filter is off.
- **Sort:** soonest start date first while "Upcoming starts only" is on. Latest start date first
  while it's off, so recent joiners come before old ones. Ties are sorted by name.
- **Paging:** 25 rows a page, with `TablePagination`, as the client-side list in
  `masterdata/OrgEntityTab.tsx` does. Changing the search or the filter goes back to the first
  page. If the list shrinks under the current page, show the last page that has rows
  (`lastRealPage`).
- Rows are not clickable in this version.

### States

- **Loading:** a spinner named "Loading new joiners".
- **Failed:** the server's message (`describeError`) with **Retry**. Never shown as an empty list.
- **Nobody yet:** "No one has accepted an offer yet."
- **Nothing matches:** shown when there are rows but the search or the filter hides them all.
  - With a search: "No new joiners match your search."
  - With no search, when "Upcoming starts only" hides everyone: "No upcoming starts."
  - Either way, while "Upcoming starts only" is on, add: "Turn off “Upcoming starts only” to see
    past starts."

## People App backend (people-ops-suite)

### Endpoint

`GET new-joiners`, with no parameters.

- **Admin only:** callers without `ADMIN_ROLE` get `403`, as on the onboarding endpoints.
- **Response:** `200` with every listed row, sorted by start date (soonest first):

```json
[
  {
    "offerId": 12,
    "firstName": "Jane",
    "lastName": "Doe",
    "personalEmail": "jane@example.com",
    "position": "Software Engineer",
    "offerType": "General",
    "offerCountry": "LK",
    "offerLocation": "Colombo",
    "startDate": "2027-01-05",
    "acceptedOn": "2026-12-10"
  }
]
```

  `offerCountry`, `offerLocation` and `startDate` can be `null`. An empty list is `[]`, not `404`.
- **Errors:** a database failure is logged with context and returns `500` with
  `{"message": "Error getting new joiners"}`. The raw error is never returned.

### The ATS connection

A new module, `modules/ats/`, laid out like `modules/promotion/`:

- `client.bal`: its own `configurable AtsDatabaseConfig atsDbConfig = ?` and client
- `types.bal`
- `queries.bal`
- `functions.bal`

The config section `[people.ats.atsDbConfig]` is added to `Config.toml.local` with empty values,
including the pool-lifetime note from `promotionDbConfig`.

The People App already reads the HRIS database: the promotion module reads `hris_promotion_*`
there. So the server should already be reachable. The ATS gets **its own read-only database user**
instead of widening the promotion user's grants:

```sql
GRANT SELECT ON hris.hris_offer             TO '<people-app-ats-reader>'@'%';
GRANT SELECT ON hris.hris_candidate_vacancy TO '<people-app-ats-reader>'@'%';
GRANT SELECT ON hris.hris_candidate         TO '<people-app-ats-reader>'@'%';
GRANT SELECT ON hris.hris_vacancy           TO '<people-app-ats-reader>'@'%';
```

The DB owners create that user and confirm the server is reachable. This is a release prerequisite.

### The query

A `sql:ParameterizedQuery`. The statuses are parameters, not string literals.

```sql
SELECT o.offer_id AS offerId,
       COALESCE(CAST(c.candidate_firstname AS CHAR), '')      AS firstName,
       COALESCE(CAST(c.candidate_lastname AS CHAR), '')       AS lastName,
       COALESCE(CAST(c.candidate_personal_email AS CHAR), '') AS personalEmail,
       COALESCE(v.vacancy_title, '')                          AS position,
       COALESCE(o.offer_type, '')                             AS offerType,
       o.offer_country  AS offerCountry,
       o.offer_location AS offerLocation,
       DATE_FORMAT(o.offer_start_date, '%Y-%m-%d') AS startDate,
       DATE_FORMAT(o.offer_updated_on, '%Y-%m-%d') AS acceptedOn
FROM hris_candidate_vacancy cv
JOIN hris_candidate c ON c.candidate_id = cv.candidate_id
JOIN hris_vacancy v   ON v.vacancy_id = cv.vacancy_id
JOIN hris_offer o     ON o.offer_id = (SELECT MAX(latest.offer_id) FROM hris_offer latest
                                       WHERE latest.candidate_vacancy_id = cv.candidate_vacancy_id)
WHERE cv.candidate_vacancy_status = 'HIRED'
  AND o.offer_status = 'ACCEPTED'
ORDER BY o.offer_start_date
```

It **never** selects the encrypted compensation columns (`offer_monthly_salary` and the rest) or
`offer_letter`.

The ATS's name, email and title columns are nullable. They are read through `COALESCE(…, '')`,
because one `NULL` read into a non-nullable record field would fail the whole list. The People
App's promotion module hit exactly this.

### Tests

These are query tests in `modules/ats/tests/`, written like the ones in `modules/database/tests/`.
They check that the query:

- keeps only `HIRED` applications and their latest offer
- keeps only `ACCEPTED` offers
- selects no compensation or offer letter column

## One WSO2 changes

| File | Change |
|---|---|
| `src/constants/perspectives.ts` | Add a child `people-onboarding-new-joiners` under Onboarding: "New Joiners", the path above, `requires: ["admin"]`. |
| `src/App.tsx` | Add the route `people-ops/onboarding/new-joiners`, which renders `NewJoinersPage`. |
| `src/config/apiConfig.ts` | Add `newJoiners: ${peopleBackendUrl}/new-joiners` to `peopleServiceUrls`, in the Onboarding block. |
| `src/features/people-ops/api/peopleOpsTypes.ts` | Add the `NewJoiner` type. |
| `src/features/people-ops/api/useNewJoiners.ts` | Add a TanStack Query hook that GETs through `fetchWithReauth`. It doesn't retry 4xx. |
| `src/features/people-ops/onboarding/newJoiners.ts` | Add the search, filter and sort functions as pure functions. |
| `src/features/people-ops/pages/NewJoinersPage.tsx` | Add the page. |
| Tests | Unit tests for `newJoiners.ts`, page tests for each state, and the rail test (`peopleOpsRail.test.ts`) gets the new item. |

Nothing else lists the Onboarding pages one by one: the rail gate reads `requires`, and the Novera
catalog has no per-page entries. The rail test is the only other place to update.

## Release

- **People App:** version 1.5.0 → **1.6.0**, a new capability, in `backend/Ballerina.toml`,
  `people-scheduler/Ballerina.toml` and `webapp/package.json`. The PR goes to `main` in
  people-ops-suite: "People App - New Joiners endpoint from accepted ATS offers".
- **One WSO2:** version 0.3.3 → **0.3.4**. The PR goes to `feat/employee-onboarding`: "One App -
  New Joiners under People Ops Onboarding".
- **Order:**
  1. The DB owners create the read-only ATS user.
  2. `[people.ats.atsDbConfig]` is added to the People App backend config **before** the backend
     is promoted. The config is required, so the backend won't start without it.
  3. The People App backend is promoted.
  4. The One WSO2 page ships when `feat/employee-onboarding` is merged and promoted.

## Approaches considered

- **The People App reads the ATS database directly.** This is the one picked: the user asked for
  the data to come from `hris_offer`. It needs only a read-only user and one query, and the People
  App already connects to the HRIS server.
- **Through the HR entity service** (digiops-hr `entity/`), which already connects to `hris`. This
  was rejected: it adds a hop and a private-repo change, and gains nothing for a read-only list.
- **The ATS hands each acceptance to the People App**, which stores it in its own table. This is
  deferred. It needs ATS changes and a new People App table. It becomes worth it when the onboarding
  email needs to record its own status per new joiner.

## Calls made in writing this spec (to check)

- "Accepted on" is the date of `offer_updated_on`. This is safe because no ATS update touches an
  accepted offer (see above).
- "Upcoming starts only" is on by default and compares against the viewer's local date.
- Sorting is soonest first with the filter on, and latest first with it off.
- There are 25 rows a page, and rows aren't clickable.
- The ATS gets its own read-only database user, separate from the promotion user.
- `atsDbConfig` is required, as `promotionDbConfig` is, rather than optional.
- People App goes to 1.6.0 (minor) and One WSO2 to 0.3.4 (patch).
