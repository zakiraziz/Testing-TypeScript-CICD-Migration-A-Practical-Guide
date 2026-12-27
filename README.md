# TypeScript Testing Starter: Task Tracker

![CI](https://github.com/zakiraziz/Testing-TypeScript-CICD-Migration-A-Practical-Guide/actions/workflows/ci.yml/badge.svg?branch=main)

A browser-based task tracker demonstrating strict TypeScript, unit and
end-to-end testing, a core-logic coverage gate, and a GitHub Actions workflow.
Add tasks with priorities and due dates, edit their details, search by title,
mark them complete, filter the list, clear completed work, and delete
individual tasks. Active tasks are ordered by priority, then due date, with
creation order as a stable tie-breaker. Overdue tasks are highlighted and
completed tasks are labeled “Completed” rather than “Overdue.” Due dates show
relative wording such as “Due tomorrow” and “Overdue by 2 days” alongside the
calendar date. Tasks are stored in this browser's local storage, and previously
saved tasks receive default priority and due-date values when loaded. Saved
data is wrapped in schema version 1; older unversioned task arrays are migrated
on read and written in the current format on the next change. If a newer or
invalid schema is found, the app displays the error and disables editing to
protect the saved data.

## Requirements

- Node.js 24
- npm

## Get started

```sh
npm ci
npx playwright install chromium
npm run dev
```

The app runs locally at the Vite URL printed in the terminal. It does not need
a backend or account.

## Checks

```sh
npm run typecheck
npm test
npm run test:coverage
npm run test:e2e
npm run build
```

The coverage command enforces a 70% line-coverage threshold for `src/core/**`.
Playwright starts the Vite development server automatically and checks task
creation, editing, search, priority sorting, overdue handling, completion,
filtering, local persistence, and deletion.

## CI and deployment

The `CI` workflow runs type checking/build, unit tests, the coverage gate, and
the browser test. It uploads the production build and deploys that artifact to
Netlify only on `main`, after the test job succeeds. Add these repository
secrets in GitHub under **Settings → Secrets and variables → Actions**:

- `NETLIFY_AUTH_TOKEN`: a Netlify personal access token.
- `NETLIFY_SITE_ID`: the target site's API ID.

The deploy job is skipped until both secrets are configured, so the test
pipeline remains usable before deployment credentials exist. Once both secrets
are set, the main-branch deployment runs automatically. For deployments
triggered independently by a hosting provider, require the CI status check in
branch protection so failed checks block merges.

## TypeScript migration notes

This starter has `strict`, `noUncheckedIndexedAccess`, `noUnusedLocals`, and
`noUnusedParameters` enabled. Application code is checked from `src/`;
configuration files are checked separately by `tsconfig.tools.json`. No
`@ts-expect-error` suppressions are needed.
