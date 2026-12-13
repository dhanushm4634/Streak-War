# PREP60_ — 60-Day Study & Placement Prep Tracker

A two-player React/Vite challenge tracker with optional real-time Supabase sync. The app does not use Supabase Authentication: players select **dhanush** or **pragadee**.

## Enable shared cloud sync

1. Create a Supabase project.
2. In its SQL Editor, run [`schema.sql`](./schema.sql) once to create the room, checklist, and taunt tables and enable Realtime.
3. Copy `.env.example` to `.env` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from the project's API settings.
4. Run `npm install` and `npm run dev`, then open the printed URL on both devices. Choose the respective player identity.

The shared room code is `PREP60-ROOM`. Keep the Supabase project URL and anon/publishable key in the client configuration only; never use a `service_role` key. Because this version intentionally has no login, the room's RLS policies allow anyone who knows the project URL to read and modify this one challenge. Do not use this setup for private or sensitive data.

## Local-only fallback

Without both Supabase environment variables, the app clearly indicates local-only mode and stores progress in the current browser. Changes will not sync to another device. If a cloud connection fails, updates remain in the browser and the app shows an offline warning.

## Features

- 60-day progress, milestones, score comparison, streaks, and dares.
- Per-player tasks, notes/links, and custom tasks.
- Live cloud updates and timestamped taunt feed when configured.
- Selectable preset taunts and custom messages.

## Scoring

+10 per task, +30 for a perfect day, -25 and streak reset for any missed day.

## v2 notes
- Re-run `schema.sql` in the Supabase SQL Editor (safe to run again). It adds the `kind` column and the two new health tasks.
- Local-only mode is removed: the app needs Supabase. Presence (online/idle) uses Supabase Realtime and needs no extra table.
- Points: +10/task × combo (1 + 10% per streak day, max x1.5), +30 perfect day, -25 per missed day. Every 7-day streak earns a shield that saves the streak on a missed day.

## Using it on several devices
Open the same site on phone and laptop and pick the same player (dhanush or pragadee): the same ticks, notes and tasks load from Supabase everywhere.
Phone cannot open `localhost`. Deploy (e.g. Vercel/Netlify with the two env vars) or run `npm run dev -- --host` and open the Network URL on the same Wi-Fi.

## Reset challenge
Only the dhanush account shows the **Reset challenge** button. It deletes all ticks/notes/taunts for both players and sets Day 1 = today. Pragadee's screen resets live. Task lists are kept. (Re-run `schema.sql` once so the reset is allowed.)
