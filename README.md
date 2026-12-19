# Tavöla Showcase

Larder is a mobile recipe and meal-planning application created by a university consulting team. The project combines an Expo React Native client with an ASP.NET Core API.

## Project source and attribution

- Source project: `CS778-LY-2025-Consulting-Challenge/Overcooked`, a private team repository.
- This is a separate showcase copy with a new Git history. The source repository is unchanged.
- This was a team project. This repository does not claim that Karson built the entire app alone.
- Draft contribution areas in the project notes include mobile language selection, parts of the backend multilingual content query and fallback, and account-profile integration. Karson will confirm the final scope before this copy is made public.
- No teammate names or contact details are reproduced here.

## Technology

Expo, React Native, TypeScript, ASP.NET Core and PostgreSQL.

## Run the local preview

Use Node.js and the Expo tooling required by the project.

1. In `frontend/`, run `npm install`.
2. Copy `.env.example` to `.env` in `frontend/`.
3. Run `EXPO_OFFLINE=1 npx expo start --web --localhost --port 8086`.
4. Open `http://127.0.0.1:8086` and choose **Skip** to enter the local demo.

The local demo uses bundled sample recipes. The original packaged database and native build folders are excluded. The ASP.NET API builds and its Swagger page responds, but database-backed routes require a PostgreSQL configuration that is not included. The recipe list and a recipe detail page were verified in the Expo web preview. The iOS simulator build is not verified.

## Configuration and scope

Third-party AI features require your own `EXPO_PUBLIC_GEMINI_API_KEY`. Google sign-in also requires client IDs. No credentials or production API URL are included. Local environment files, database files, dependencies, generated native projects and build output are excluded. Confirm permissions for bundled recipe images, fonts, video and other team materials before public release. This repository has no open-source license.

## Desktop and local kitchen preview

Run Docker Desktop, then run `sh backend/local-demo.sh` from the repository root with the .NET 9 SDK installed. This starts a dedicated PostgreSQL 16 container on loopback port 55432 and the development API on port 5050. The first run creates an ignored password file, a named volume, the local guest and the illustrated sample recipes. Keep the password file together with the database. Stop the API with Ctrl+C and the database with `docker stop larder-preview-db`. This development setup uses an anonymous guest and must stay local.

Use the Expo web instructions above in another terminal. At 900px and wider the browser switches to desktop navigation. Use Discover to open a recipe, choose a future time, select Schedule and check Week plan. Guest plans are stored locally and scheduled catalogue meals sync with the preview database. Shopping entries can be used locally. The account view checks the API catalogue independently of the bundled sample collection. The endpoint `/api/preview/status` reports database recipe count and whether a model key is configured.



The cooking endpoint reserves attempts before contacting the provider. Per UTC day, `Demo__Quick=25` short questions and `Demo__Recipe=5` recipe, long or photo requests per IP share a `Demo__Total=200` site ceiling. Classification uses request text and image presence. Output caps are 400 and 2600 tokens. Failures after reservation count. Configure `EXPO_PUBLIC_DEMO_EMAIL` to change the contact link. Resetting local data does not restore server usage.

Before hosting, configure a private persistent `Demo__Storage` directory, trusted proxy handling and provider billing controls. Use one process with this file counter. Multiple replicas require shared atomic storage. This limit covers kitchen chat only. It does not secure anonymous database endpoints.

## OpenCode inference

Set the server environment variable `OPENCODE_API_KEY` and restart the API. In Development the backend also accepts a private, single-line file at `~/.config/portfolio/larder.key`. Never put this key in source control or a browser bundle. The server sends requests to `https://opencode.ai/inference/openai/v1/chat/completions` with `model=deepseek-v4.1-flash`. Override the model ID with `OPENCODE_MODEL`. A configured OpenCode key takes priority over existing provider settings. Requests are not retried on a different provider. Only submit content you are comfortable sending to the service.

### Recipe photography

DeepSeek handles recipe text. The first two recipes in a response automatically request an illustrative AI cover through OpenCode Muse Image 2.0. Only dish names and ingredient names are submitted to that model. Set Covers__Daily (default 20) and Covers__PerIp (default 6) to limit new attempts per UTC day. Set either to zero to serve cached images only. Use persistent private storage for Covers__Storage. Local cache and quotas assume a single process. Before public release, require authenticated access to cover generation.

### Local AI testing

The loopback-only local-demo.sh launcher enables unlimited local development requests for chat, recipes and covers. Provider billing and provider rate limits still apply. Set `Larder__LocalUnlimited=false` to test visitor quotas. Keep this flag off for shared servers, proxies and tunnels. Production always enforces the application quotas.
