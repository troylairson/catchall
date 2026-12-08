# Family Board

A family calendar for a wall display, with a phone view. It shows everyone's day in
their own color, answers "is today a chess club day?" for the kids, and shows when a
parent is traveling. See [PLAN.md](PLAN.md) for the design and roadmap.

**Status:** phases 1 and 2 are built: the wall display, the phone view, people and
colors, kid activities with school-calendar skips, one-time changes, snow days, trips,
and backups. Phase 3: iCloud and Google calendars sync (read-only). Automatic trip
detection is next.

## Screens

| Address | What it shows |
|---|---|
| `/` on a wide screen | Wall display: Today, Week, Kids and an idle clock |
| `/` on a phone | Today's agenda, with day-by-day navigation and per-person filters |
| `/#/lists` | Groceries and Family to-do: check off, add, assign a person or due date |
| `/#/meals` | This week's dinners, who's cooking, saved meals and their ingredients |
| `/#/kids` | Yes or no for each kid activity today, with the next date |
| `/#/activities` | Add and edit activities; cancel, move or add a note to one date |
| `/#/settings` | Names, colors and emoji; calendars; snow days; trips; display settings; sample data |
| `/#/wall` | Forces the wall layout on any screen |

## Develop

Requires Node 22.5 or later (it uses the built-in `node:sqlite`).

```bash
npm install
```

```bash
npm run dev:server
```

```bash
npm run dev
```

Open http://localhost:5173. The Vite dev server proxies `/api` to the API on port 8710.

```bash
npm test
```

```bash
npm run build && npm start
```

`npm start` serves the built app and API together on http://localhost:8710.

Environment variables: `PORT` (8710), `DATA_DIR` (`.data`), `BACKUP_DIR`
(`$DATA_DIR/backups`), `DEMO_DATA` (`0` skips sample data on first run), `WEATHER`
(`0` turns off weather requests), `SYNC_MINUTES` (10), `CALDAV_URL` (iCloud; point it
at another CalDAV server for testing), `SECRET_KEY` (base64, 32 bytes; otherwise a key
is generated into `$DATA_DIR/secret.key`).

## Meals and lists

- **Dinners:** type a dinner for any day of the week, or pick one you've had before.
  New dinners are saved as meals automatically. Tonight's dinner, and who's cooking,
  show at the top of Today.
- **Saved meals:** give a meal a recipe link and its ingredients (one per line). Then
  "Add this week's ingredients to Groceries" adds everything for the week's dinners,
  skipping items already on the list. "Copy the week before" fills empty days from the
  previous week.
- **Lists:** Groceries and Family to-do. Anyone can check items off on the wall or a
  phone. Checked items stay, faded, for two days, or until you clear them. A to-do with
  a person and a due date also shows in that person's column on that day, and stays on
  Today until it's done.

## Chores and doubles

- **Repeating to-dos:** on Family to-do, "Add a person, due date or repeat" offers every
  day, every week or every other week on chosen days, or every month. Only the next one
  is open; checking it off adds the following one, and unchecking takes that back.
- **No doubles:** a calendar event that's clearly the same as a kid's activity (same kid,
  same day, overlapping times or all day, and a shared key word such as "swim" or
  "robotics") is hidden, and the activity shows instead, since it knows about school
  days, trips and one-off changes. Generic words like "club", "practice" and "lessons"
  don't count as a match on their own.

## Events added by hand

Settings → Events adds one-off things that aren't on any calendar, such as the days a
kid buys lunch at school. Choose who (a person or Everyone), describe it, and pick one
or more dates. Add a start time (and optionally an end time) or leave it blank for an
all-day item. Each date shows in that person's column and can be removed on its own.
These events live only on the box; they aren't written to iCloud or Google.

Choose **Repeats** for something regular: every week or every other week on chosen days,
or monthly (for example the 1st & 3rd Monday), with an optional end date. "Skip days
with no school" leaves out breaks, holidays, snow days and summer, which suits things
like school lunches. Single dates can be skipped (and brought back) without touching
the rest of the series.

## Connecting iCloud calendars

In Settings → Calendars, each person connects their Apple ID once with an
app-specific password (appleid.apple.com → Sign-In and Security → App-Specific
Passwords). The board lists the account's calendars, and for each you choose whether
to show it and whose column it goes to. A calendar named like "Family" or "Shared"
starts in the Family row.

An event whose title names someone, or uses one of their keywords from Settings, goes
to that person's column whichever calendar it's on: "Lincoln Chess" on Troy's calendar
shows in Lincoln's column. Events that name no one go to the calendar's owner, or to
the Family row.

- The board only reads calendars. It never changes anything in iCloud.
- Passwords are encrypted with the key in `secret.key` in the data folder. Keep that
  file with the database. A restored database without its key can't sync until each
  account is connected again.
- The same event on two calendars (an invitation, or the shared calendar seen from
  both accounts) shows once, in every column it belongs to.
- If a sync fails or is over an hour old, the wall and phones show a notice.

## Connecting Google calendars

Google needs a one-time setup in Google Cloud (free), then each person signs in once.

1. At console.cloud.google.com, create a project named "Family Board".
2. APIs & Services → Library → **Google Calendar API** → Enable.
3. Google Auth Platform → Get started: app name "Family Board", your email, audience
   **External**.
4. Audience → **Publish app**. Apps left in "Testing" have their sign-ins expire every
   7 days. Google won't verify a personal app like this, and doesn't need to: you'll see
   an "app isn't verified" screen during sign-in, and Advanced → Go to Family Board
   continues.
5. Clients → Create client → type **Desktop app**. In Family Board, go to Settings →
   Calendars → Add Google and enter the client ID and secret.

Then, for each person: **Sign in with Google** opens Google's sign-in. After you
approve, the tab goes to `http://127.0.0.1:8710/?…` and fails to load. That's expected:
copy the whole address from that tab and paste it into Family Board. Doing it this way
means the box needs no public HTTPS address.

- Calendars you own start shown. Holidays, birthdays and other people's read-only
  calendars start hidden; turn them on in Settings if you want them.
- Events you declined are left out.
- The refresh token and client secret are encrypted with the same `secret.key` as the
  iCloud passwords.

## TV mode

Open `http://<server>:8710/#/tv` in a TV's browser (on Google TV, Fully Kiosk Browser works well
and can be opened by Home Assistant at set times). Set it up under Settings › TV mode:

- **Screens:** which screens it rotates through, in order, and how long each shows (Today 45 s,
  then the clock 20 s, to start).
- **Light or dark:** the TV has no buttons for this, so it's set here: match the TV, light, dark,
  or dark during the dimming hours.
- **Text size:** Smaller, Normal, Larger or Largest. The clock always fills its half of the screen;
  everything else grows.

A second TV can look different by adding options to its address, e.g. `#/tv?theme=dark&size=115`
(theme: auto, light, dark, night; size: 85, 100, 115, 130).

The board is laid out at 1280×720 and scaled to fill the screen, so it looks the same on any TV and
needs no zoom setting in the browser. The remote's ◀ ▶ step through every view and the clock; the
bottom bar shows while you use the remote, and the rotation pauses for 2 minutes after the last press.
Touch-only controls (+ Add, the sun/moon switch, Settings) are hidden.

## Install on ZimaOS

1. Merge to `main`. The **Family Board image** workflow tests the app and publishes
   `ghcr.io/troylairson/family-board` for amd64 and arm64.
2. The first time, make the package public (GitHub → your profile → Packages →
   family-board → Package settings → Change visibility), or run `docker login ghcr.io`
   on the ZimaOS box with a personal access token that can read packages.
3. In ZimaOS: App Store → Custom Install → Import, then paste
   [`docker-compose.yml`](docker-compose.yml). To start without sample data, change
   `DEMO_DATA` to `"0"` before installing.
4. Open `http://<zima-box>:8710` on the wall display, and on phones.

After that, every merge to `main` reaches the box overnight. The bundled Watchtower
container checks for a new image at 4 AM.

**Data and backups:** the database is `/DATA/AppData/family-board/family-board.db`. A
copy is written to `/DATA/Backup/family-board/` every night after 2 AM, and the last
14 are kept. To restore, stop the app, copy a backup over `family-board.db`, and
delete any `family-board.db-wal` and `family-board.db-shm` files next to it.

**Security:** there are no logins yet (QR pairing and phone sign-in are phase 4). Keep
port 8710 reachable only from your home network or Tailscale, and don't forward it
from your router.

## Layout

```
src/shared/   types, dates, colors, school calendar, recurrence engine (+ tests)
src/server/   Hono API, node:sqlite storage, sample data, weather, backups (+ tests)
src/web/      React app: wall views, phone views, settings, activity editor
data/         transcribed school calendars
```
