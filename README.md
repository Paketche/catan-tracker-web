# Catan Tracker Web

A React, Vite, and TypeScript web app for playing Catan with an iPad in landscape.
The native project is preserved separately in ../catan-tracker.

## Run locally

Use Node.js 22.12 or newer.

~~~sh
npm install
npm run dev -- --host 0.0.0.0
~~~

Open http://localhost:5173/catan-tracker-web/ on your computer. On an iPad on the
same Wi-Fi, replace localhost with your computer's local IP address. Portrait
screens show a prompt to rotate the device.

## Features

- Light and dark themes, with a sun/moon switch in the lobby and game headers.
  The app follows your device appearance until you switch; your choice is saved locally.
- Explanatory text is available through i buttons beside headings. Help pop-ups
  close with an outside tap, their close button, or Escape, including inside editors.
- Lobby for 3–6 named players, coloured avatars, a colour picker, touch and keyboard
  drag reordering, and a choice of list order or a one-time random shuffle.
  Random order is the default; turn it off to reorder players using drag handles.
  Player colours include teal and purple.
- Initial placement in forward/reverse order, with one village and road per turn,
  a setup checklist, and a display of the remaining placements.
- Configurable turn countdown with a 60–180 second slider in 10-second steps,
  defaulting to 120 seconds.
  Setup placements are untimed; Start rolling starts the first countdown, and
  Next turn restarts it. At zero, choose Next turn or OK to finish the current
  turn. Countdown deadlines and dismissed alerts survive reloads.
  Tap the timer to pause or resume it; its icon shows the available action.
  Paused time survives reloads, and each new turn starts running automatically.
  A short chime plays once when the countdown reaches zero, alongside the
  visual alert. Normal taps and key presses enable audio in the browser.
- Manually entered longest continuous road lengths, villages, city upgrades, and up to three adjacent production
  tiles per building. Names are Settlement A–Z separately for each player, with
  Village or City shown separately. Upgrading keeps the name.
- Roads, Knights, and Settlements tabs show one section at a time, with Settlements
  selected by default. Use arrow keys, Home, or End to switch tabs. During setup,
  Settlements and Roads are available, with road placement controls in Roads.
- Quick actions below the roll summary let the active player add a village,
  increase their longest road length by one, or play a knight card. Each opens
  the relevant tab; a knight is counted only after its robber move is confirmed.
  During setup, quick actions offer Add village and Place road, with each
  disabled once that piece has been placed for the current placement.
- Shared-hex suggestions with neighbouring player avatars, one per building.
  Hexes with three neighbouring buildings cannot accept a fourth.
- Games automatically start with one desert for 3–4 players or two for 5–6,
  with the robber on the first desert. Reuse these hexes for adjacent settlements
  and robber moves; deserts cannot be created or changed into productive hexes.
  Saved games gain any missing deserts without changing the robber’s position.
  Deserts have no production number or resource payout.
- Per-roll resource production, robber blocking, adding previously unentered
  robber tiles, undo, and fixed player turn order.
  The robber dialog marks its current hex with a robber icon and Current label;
  confirmation requires selecting a different hex, including knight moves.
  Enable Automatic dice rolls in the lobby to replace the number pad with a
  Roll die button in the empty turn summary. It rolls two six-sided dice and
  records their total. Automatic rolls start off in each fresh lobby; an
  existing game keeps its chosen dice mode when reloaded.
  Each turn starts with a centered “Player Name has not rolled yet.” message;
  the production summary shows only rolls from that turn.
  Next turn requires a roll for the current turn; pressing it early shakes the
  empty summary, or highlights it when reduced motion is enabled.
  The dice pad includes 7; its summary offers Move robber without recording
  another roll. Undoing that 7 restores the previous robber position.
  Resources denied by the robber appear crossed out with Blocked by robber;
  both received and blocked amounts are saved with each roll.
- A compact robber panel below the number pad shows a pawn icon and the blocked
  hex with neighbouring avatars. Move robber opens the dialog with an optional 7 roll.
  The right column scrolls; the player panel expands to show every player.
- Points: villages 1, cities 2, and a manually marked Longest Road bonus of 2 with
  a minimum of five connected roads. Setup road placements are tracked in the
  Roads tab; when rolling begins, longest road lengths start at one and
  can be adjusted to match the board. Played-knight counters automatically award Largest Army
  (+2) at three knights; the holder retains the bonus on ties.
  Play knight opens the robber dialog and adds a knight only when the move is
  confirmed. Cancelling changes neither the robber nor the knight count.
  The −/+ counter controls also allow manual maintenance without moving the robber.

Lobby and game state are saved locally in this browser. They are not synchronized
between devices. Players' hands are not recorded.

See [REQUIREMENTS.md](REQUIREMENTS.md) for the full requirements.

## Verification

~~~sh
npm test
npm run lint
npm run build
~~~

## GitHub Pages

The included .github/workflows/pages.yml builds and deploys the app whenever main
is pushed. In the destination repository, choose Settings → Pages → Source →
GitHub Actions. No backend is required.

The workflow automatically sets the base path to the repository name. For a
manual build, the default base path is /catan-tracker-web/; set BASE_PATH to
another repository path if needed.

GitHub publication requires signing in to github.com. The intended separate web
repository is Paketche/catan-tracker-web; the native repository is
https://github.com/Paketche/catan-tracker-rn.
