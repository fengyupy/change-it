# E2E / UI tests

Run the pure frontend page and the browser regression suite without any backend service:

```sh
npm run test:e2e
```

The suite starts a local static HTTP server on port `8123`, then executes the QA cases in Chromium, Firefox, and WebKit/Safari. It produces an HTML report in `e2e-report/` and screenshots in `e2e/artifacts/<browser>/`.

## Environment

- Node.js 22 or newer.
- Playwright 1.66.1 or newer, with Chromium, Firefox, and WebKit available.
- No application backend, database, or authentication service is required or expected.

## Adding or updating cases

- Keep test names aligned with the QA case IDs in the workflow artifact.
- Do not modify the production frontend files from these tests.
