# MineShield — Intelligent Mine Safety

A lightweight, browser-based research prototype for mining hazard monitoring, dynamic evacuation, sensor placement and predictive analytics. The software uses synthetic mine layouts and telemetry by default. It is not a certified or operational mine safety system.

## Run locally

Requires Python 3 for static demos and Node.js 20+ for tests and the API. Run `npm ci` first.

```sh
npm start
```

Open http://localhost:4173. If using VS Code Live Server, open the project root (not a raw file URL). HTTPS or localhost is required for browser Web Crypto.

## Features

- Public district reports, sensor notices and bilingual awareness. Research workspace requires staff access.
- Email sign-in, private reporting, staff review and moderator-managed administrator roles.
- Underground and opencast conceptual layouts, six sensor channels, live synthetic telemetry.
- Edge threshold anomaly rules, simulated surface-link blackout and buffered sample count.
- Weighted Dijkstra and seeded ant colony pathfinding; static route benchmark.
- Seeded genetic sensor placement with greedy and sequential baselines; sampled coverage/redundancy in two dimensions, illustrative costs.
- Predictive laboratory: persistence, moving average, regularized lagged linear regression, seeded random forest regression. Models actually execute on each experiment. Chronological train/holdout split; one-step forecasts use prior observed target readings (not recursive long-horizon prediction).
- CSV upload with sorted, unique ISO timestamps and complete numeric columns; 40–5,000 observations, maximum 2 MB. Download current dataset, predictions and run records.
- Model registry with executable algorithm configurations and version history. New algorithm families require code changes; no arbitrary model execution or uploaded binaries.
- Local browser experiment history (up to 30 runs) and SHA-256 hash-linked safety audit records. Hash chaining is not a distributed or immutable ledger; a browser owner can rewrite the entire chain.

## Structure

```
index.html                Site shell
src/
  app.js                  UI, navigation and workflow orchestration
  styles.css              Responsive institutional design
  data.js                 Mine topologies, telemetry, CSV and local storage
  algorithms.js           Graph routing and sensor-placement optimization
  ml.js                   Regression training, evaluation and model registry
  ledger.js               Web Crypto audit chain
  visuals.js              Responsive canvas maps and charts
  citizen.js              Citizen-facing pages and local reporting
tests/
  core.test.js            Unit and integration checks
  browser-smoke.py         Optional Playwright browser smoke suite
```

## Tests

```sh
npm test
```

Optional browser smoke tests:
```sh
pip install playwright
python -m playwright install chromium
python tests/browser-smoke.py
```

Set CHROMIUM_PATH if using an external Chromium installation.

## Deployment (later)

Import this private repository into Vercel using its Git integration. The checked-in vercel.json configures the Other framework, npm run build, and dist output. Only index.html and src/ are published. No secrets or environment variables are required.

## Research limits

All mine locations, geometry, sensor values, thresholds, worker counts and cost figures are illustrative. Do not use them for field safety decisions. Physical edge gateways, ML anomaly detection on embedded hardware, multi-day LSTM/GNN forecasting, genuine 3D placement, certified equipment, multi-organization Hyperledger Fabric, real field testing are future work. No affiliation, grant approval or operational authorization is claimed.

## Accounts on Vercel

Use Account to try Citizen, Admin and Moderator. Demo changes survive switching roles within one tab and reset on reload. Use fictional details only. The static server runs demos only. Research experiments stay in the browser.

For real accounts set server environment variables in Vercel and redeploy over HTTPS. Use separate preview credentials.
- MONGODB_URI for a transaction-capable MongoDB Atlas replica set with read/write and index access to mineshield. Allow network access from the deployment.
- RESEND_API_KEY and MAIL_FROM for a verified sender.

Verify your email with the eight-digit code. Only ysharma8502@gmail.com manages administrators. Other accounts must sign in before promotion. Test permission changes with a second account. Check the logged-out report list before and after approval. Never copy personal details into public summaries.

Three submissions per account per hour. Text similarity screens recent duplicates for 24 hours. Lists show the latest 100 reports. Opt-in email covers verified reports only. Delivery runs inline without retries. Add a queue before wider use. Sensor notices reflect simulated data in the current browser only.

## Research workspace access and motion

The research workspace, including its direct hash routes, is hidden and gated for visitors and Citizen accounts. Real staff navigation checks the server session and current administrator/moderator permissions through the researchAccess action. Existing report review and administrator management remain enforced by the API. Demo staff roles are intentionally accessible for presentations and cannot exercise real backend privileges.

Research algorithms and synthetic examples remain browser-side code. The workspace is a UI restriction for those public algorithms, not a private data delivery service. On-device experiment history and ledger records now use separate namespaces for staff accounts and demo sessions. Older unscoped experiment records remain in browser storage and are not copied into a demo or user account automatically. Do not store confidential field data in browser storage.

The evacuation pointer follows the computed path by distance; sensor placement animates the final optimized nodes and displays the recorded generation coverage history. Reduced-motion preferences disable these animations. The local ledger timeline can be filtered by event type and verifies the whole chain.

## Google sign-in (preview)

Create a Web application OAuth client in Google Cloud Console with the External audience and basic OpenID/email access. Use the stable Vercel preview alias rather than a changing deployment URL. Add the exact callback URL (HTTPS, /api/google) to Authorized redirect URIs. In Vercel Preview environment configure GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and GOOGLE_REDIRECT_URI. Keep the secret server-side. Redeploy after changes. If the consent screen is in Testing, add the intended Google accounts as test users. Google Workspace organizational policy may restrict external apps.

The authorization code flow uses PKCE, one-time state, nonce, verified Google ID tokens and the existing HttpOnly session cookie. Google-hosted verified email addresses link to existing MineShield accounts, retaining their report IDs and roles. The original OTP method remains available for configured recipients; Google login does not enable Resend email delivery to arbitrary addresses. No production deployment has been made.
