# Project Rules

## Stack and Structure
- Build a React application in TypeScript.
- Keep React Router routes in `src/App.tsx`.
- Put source code under `src/`, pages in `src/pages/`, and components in `src/components/`.
- Use Tailwind CSS and prefer the installed shadcn/ui components; do not edit the prebuilt UI component files.
- lucide-react, shadcn/ui, and Radix UI components are installed.

## Data, Auth, and Security
- Never create or modify database tables, views, policies, functions, or auth logic. Use only existing objects described by the user.
- Use Supabase anon/publishable credentials from environment variables only. Never use a service_role key.
- Check the authorized role on every protected route: `admin`, `teacher`, or `student` (guardian may be added later).
- Teachers must never see fee, payment, or due data.
- Store lowercase enum-like text values; display friendly labels in the UI.
- Never calculate money totals or quiz scores in the frontend. Use the provided server/RPC/view results.
- Prefix CSV cells beginning with `=`, `+`, `-`, or `@` with a single quote.

## UX and Localization
- Mobile-first; support 360px-wide screens without horizontal page scrolling.
- Use cards instead of tables on phones, at least 44px tap targets, and 16px inputs.
- English is the primary UI language. Use Bangla only as a small subtitle on page titles.
- All dates and times use Asia/Dhaka (UTC+6). Interpret date-time input in Dhaka time and save ISO strings with the `+06:00` offset.
- Every page needs loading, empty, and error states. Disable submit buttons while saving.

## Available UI
- Prefer installed shadcn/ui components after importing them; create separate components for custom styling or behavior.
- Update the main page when adding components that should appear in the app.

<!-- nitro:start -->

## Nitro Server Layer

This project has a Nitro server layer for backend API routes. A `nitro.config.ts` at the app root sets `serverDir: "./server"` — do not move or remove it.

### vite.config.ts

`vite.config.ts` already imports `nitro` from `"nitro/vite"` and registers `nitro()` as the LAST entry in the `plugins` array. Do not move it earlier — it must run after Vite's module-transform middleware, otherwise Nitro's SPA fallback intercepts Vite internal URLs (`/src/*.tsx`, `/@vite/client`, `/@react-refresh`, `/@fs/*`) and returns `index.html`, breaking the preview.

### API Route Conventions

- Write routes in `server/routes/api/` (NEVER top-level `/api/`).
- Dynamic routes: `[param].ts`. Method-specific: `hello.get.ts`, `hello.post.ts`.
- Runtime config: `useRuntimeConfig()` (env vars prefixed with `NITRO_`).

### Imports — read carefully

Imports come from two different sources:

- `defineHandler` and `useRuntimeConfig` are imported from **`"nitro"`**.
- **Every request/response helper comes from `"nitro/h3"`** — Nitro v3 re-exports h3 utilities through that subpath. Common ones: `readBody`, `readValidatedBody`, `getQuery`, `getRouterParam`, `getRouterParams`, `createError`, `sendError`, `setResponseStatus`, `getRequestHeaders`, `getRequestURL`, `setCookie`, `getCookie`, `deleteCookie`.

Worked example — `server/routes/api/todos.post.ts`:

```ts
import { defineHandler } from "nitro";
import { readBody, createError } from "nitro/h3";

export default defineHandler(async (event) => {
  const body = await readBody<{ title?: string }>(event);
  if (!body?.title) {
    throw createError({ statusCode: 400, statusMessage: "title is required" });
  }
  return { ok: true, title: body.title };
});
```

### Server-side packages

Any package used inside `server/` (database drivers like `@neondatabase/serverless`, auth SDKs, third-party API clients) must be in `package.json`. Add it before writing the first server file that imports it. NEVER import these from `src/` — code under `src/` ships to the browser, so importing server packages there leaks them and usually breaks the build.

### Common mistakes

- `import { readBody } from "nitro"` → wrong. h3 utilities are not exported from `"nitro"`. Use `"nitro/h3"`.
- `import { readBody } from "h3"` → wrong. Even though Nitro is built on h3, you import through `"nitro/h3"` (the version Nitro re-exports), not `"h3"` directly.
- `nitro()` placed before `react()` in `plugins` → wrong. Must be the LAST entry, otherwise the SPA fallback intercepts Vite internals.
- Omitting `nitro()` from `vite.config.ts` entirely → `/api/*` returns `index.html` instead of JSON.
- Importing server-only packages or referencing server-only env vars (`process.env.DATABASE_URL`, secrets) from `src/` → wrong. The Vite client bundle is public; this leaks them. Server code lives in `server/` only.

<!-- nitro:end -->
