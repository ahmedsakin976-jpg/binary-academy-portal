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
