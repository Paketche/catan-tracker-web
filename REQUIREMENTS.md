# Catan Tracker requirements

This document records the requirements discussed so far. Each item has an ID
so it can be referenced when requesting a change. Confirmed requirements describe
the intended app; they do not indicate that a feature has been implemented.

## 1. Platform

| ID | Confirmed requirement |
| --- | --- |
| P1 | Build an app for tracking Catan games. |
| P2 | The app will be used on an iPad. |
| P3 | Build a web app using React, Vite, and TypeScript, in a separate project from the native version. |
| P4 | The app must be used only in landscape orientation on iPad. |
| P5 | Represent players with coloured avatars instead of plain colour boxes. |
| P6 | Host the web app on GitHub Pages. |
| P7 | Add dark mode throughout the app, keeping text readable and player and resource colours distinguishable. |

## 2. Game setup

| ID | Confirmed requirement |
| --- | --- |
| G1 | Provide a way to start a new game. |
| G2 | Allow players to be added during game setup. |
| G3 | Support 3–6 players per game. Two-player mode is not needed. |
| G4 | Each player must have a name. |
| G5 | Each player must have a colour. |
| G6 | Before starting the game, provide a switch to choose between using the player list order and having the app randomize the turn order. |
| G7 | When player list order is selected, turns follow the order of players shown in the app's setup list. |
| G8 | When randomized order is selected, the app shuffles the players to establish the game's turn order. |
| G9 | Tapping the colour beside a player's name opens a colour selection dialog. Do not show the full colour picker inside each lobby player card. |
| G10 | Reorder lobby players by dragging and dropping them. Do not show Move up or Move down buttons. |
| G11 | Display the remove-player control as an × button. |
| G12 | Tapping the drag handle or holding it without moving must leave the player order unchanged. Reordering requires dragging to a different position. |
| G13 | Hide Add player while the on-screen keyboard is open, and show it again when the keyboard closes. |
| G14 | Hide Add player when six players are present; do not replace it with a spots-filled message. |
| G15 | Expand the player colour picker with more colours beyond the existing six, and use the selected colours consistently for player avatars throughout the app. |

### Opening placement phase

| ID | Confirmed requirement |
| --- | --- |
| T1 | Start each new game with a setup phase. Each player places one village and one road on each of two placement turns. |
| T2 | Take the first placement pass in the established order, then reverse it for the second pass, e.g. G → K → M → M → K → G. |
| T3 | After setup, start rolling with the first player and keep the original order for normal turns, e.g. G → K → M → G. |
| T4 | Clearly display that the game is in the setup phase. |
| T5 | Allow rolling only after the placement phase is complete. |
| T6 | Show setup progress in the placement order. The current implementation lists only remaining placements and highlights the current player. |
| T7 | TODO: During the second (reverse-order) placement pass, show the starting resources each player receives from their newly placed village: one resource from each adjacent productive hex, regardless of its production number. Desert hexes award nothing. The first placement pass awards no resources. This summary does not track the player's hand or resource inventory. |

## 3. In-game layout

| ID | Confirmed requirement |
| --- | --- |
| L1 | Use the right third of the landscape screen for the player list and roll number pad. |
| L2 | The roll number pad contains 2–12, excluding 7. |
| L3 | Use the left two thirds for managing roads, villages, and cities. |
| L4 | The app does not model or display a board map. |
| L5 | Put a compact robber section below the number pad. The grey pawn-shaped robber icon/title and blocked hex share one row. Keep neighbouring avatars on the hex; omit the separate affected-player list. Place a full-width Move robber button underneath. |
| L6 | The right third scrolls vertically as a whole. Cap the players section at 320px and prevent it from shrinking under the roll and robber panels; longer player lists scroll inside the cap. |
| L7 | Add a visible in-game timer or chronometer (stopwatch). |

## 4. Roads, villages, and cities

| ID | Confirmed requirement |
| --- | --- |
| B1 | Provide a way to track each player's roads; the road section's displayed count must follow B27. |
| B2 | Provide a way to add villages belonging to players. |
| B3 | Display up to three adjacent production numbers underneath each village. |
| B4 | Provide a way to distinguish individual villages without a map. The identification method is still to be chosen. |
| B5 | Allow villages to be upgraded to cities. Always use Settlement A–Z as the name and show Village or City separately; upgrading does not change the name. |
| B6 | Do not offer custom names for settlements or hexes. Use automatic lettered settlement names and numbered hex labels. |
| B7 | Opening Add village must start a fresh dialog without retaining the previous draft. Each new hex form starts without a selected production number or resource. Editing a building loads its saved adjacent tiles. |
| B8 | Show the resource colour alongside the number and resource name in the Add village dialog's hex choices. |
| B9 | Place a + / Add hex tile next to the existing hex choices, matching their size, instead of a full-width Create a new hex button. |
| B10 | Show hexes once in the village dialog, with selection indicated on the tiles. Remove the separate Adjacent tiles section. |
| B11 | Tapping a hex already added as adjacent opens editing controls for its number and resource, with an option to remove it from the village. |
| B12 | Removing a newly created hex from the current village draft frees its number for the next new hex. Existing saved hex identifiers stay stable. |
| B13 | Hide Add hex when three hexes are selected, and show the selected count in the heading as Adjacent hexes · n/3. |
| B14 | Make all resource selection buttons the same width and height. |
| B15 | Scope visible hex labels to each village or city: its adjacent hexes are Hex 1, Hex 2, and Hex 3. Shared physical tiles keep their internal identity. |
| B16 | The village dialog's Adjacent hexes section shows only that village's selected hexes. A new village starts at 0/3 with no previous village's tiles or open hex editor. |
| B17 | Scope settlement letters to each player: every player's first settlement is Settlement A, followed by Settlement B, etc. Removing a settlement does not rename the others. |
| B18 | When adding a hex, suggest existing hexes for reuse and show the colours of players whose buildings touch each one. Distinct tiles with identical numbers and resources must remain distinguishable. |
| B19 | Existing-hex suggestions use a larger resource marker and smaller coloured player avatars. Show one avatar per neighbouring village or city, including repeats when one player has multiple buildings. Omit player and building names. |
| B20 | Place neighbouring player-colour markers at the bottom right of existing-hex suggestions and display production numbers in bold. |
| B21 | A hex can have at most three neighbouring villages/cities. Do not suggest a full hex when adding a village. Each city occupies one corner, and multiple buildings from the same player count separately. |
| B22 | Visually separate existing-hex suggestions from the Add hex form in the village dialog. |
| B23 | All hex tiles use the same width and height throughout the app, including building cards, village and robber dialogs, Add hex, and the desert option. |
| B24 | Show neighbouring player avatars on the hexes displayed in village/city cards, at the bottom right, one per building touching that hex. |
| B25 | Settlement cards show only Village or City as their type; omit the resource per tile statement. |
| B26 | Add Desert as a hex type in village and robber Add hex dialogs. Deserts have no production number or resource payout. Allow one distinct desert in 3–4-player games and two in 5–6-player games. Reuse existing deserts and show neighbouring avatars; each desert still supports at most three settlements. |
| B27 | The roads section must show each player's longest continuous road length instead of the total number of road pieces used. |
| B28 | TODO: Use wheat's current colour (#b38a2e) for brick, and yellow for wheat. Apply these resource colours consistently throughout the app. |

## 5. Points

| ID | Confirmed requirement |
| --- | --- |
| Q1 | Track and display each player's point total. |
| Q2 | Each village is worth 1 point. |
| Q3 | Each city is worth 2 points. Upgrading a village replaces its 1 point with 2. |
| Q4 | Longest Road is worth 2 points and requires at least 5 roads. |
| Q5 | Provide a button to mark the Longest Road holder manually. |
| Q6 | Track played knights per player with −/+ controls for manual maintenance. Put Play knight below the counter, right-aligned beside Largest Army status, matching the Longest Road layout. It opens the robber dialog without the Record a roll of 7 option. Confirming moves the robber and adds one knight; cancelling changes neither. Manual counter changes do not move the robber. |
| Q7 | Largest Army gives 2 points at a minimum of 3 played knights. Award it automatically; the holder retains it on ties and a higher count takes it. Corrections recalculate ownership; tied leaders without a holder remain unclaimed. |
| Q8 | TODO: Show a brief confetti celebration after the user confirms End game. Cancelling must not trigger confetti. Respect reduced-motion preferences and keep the celebration from blocking interaction. |

## 6. Roll entry and resource production

| ID | Confirmed requirement |
| --- | --- |
| R1 | Players roll physical dice; the user records the result by tapping the number pad. |
| R2 | For each entered roll, determine the resources each player receives from their villages and cities. |
| R3 | Do not record players' hands or maintain current resource inventories. Resource production from a roll does not represent a player's current hand. |
| R4 | The robber dialog suggests entered building hexes, sorted by production number ascending, followed by deserts. Show the number, resource name, and resource colour; deserts have no number. Omit hex names. |
| R5 | Use the same tile cards in the robber dialog as the existing-hex suggestions in Add village: bold numbers, larger resource markers, and smaller player-colour markers at the bottom right, one per neighbouring building. |
| R6 | Put an Add hex tile at the end of the robber's hex choices, using the same number/resource controls and Add/Cancel actions as the village dialog. |
| R7 | Highlight the latest recorded roll's number-pad button with a different colour. Undo restores the previous roll's highlight; no roll or a 7 leaves all number buttons unselected. Next turn clears the highlight as specified in R11. Repeated taps still record separate rolls. |
| R8 | Move robber opens its dialog with recording a 7 off by default; the switch remains available to record a roll of 7. The robber panel shows the blocked tile's number/resource and neighbouring avatars, without a separate affected-player list. Desert shows no production blocked. |
| R9 | For each roll, display would-be resources blocked by the robber crossed out with Blocked by robber. Show received resources normally, including when a player receives some resources and loses others. Save blocked amounts with the roll so later edits cannot change past results. Rolls of 7 show no blocked resource awards. |
| R10 | Title the roll results as Player name Rolled: N, using the player who recorded that roll. Advancing turns or selecting another player must not change the saved roller's name. |
| R11 | Clicking Next turn must clear the displayed roll summary, including the roller/result heading and received and blocked resource amounts. Remove the accent colour from the previously highlighted numpad button so all numbers return to their default appearance and the new turn starts with an empty roll section. Keep recorded roll history available for undo. |
| R12 | Require a recorded roll for the current turn before advancing. Pressing Next turn without a roll shakes the Player Name has not rolled yet box without showing a prompt. Respect reduced-motion preferences with a static highlight. A recorded 7 counts as a roll; moving the robber or playing a knight without recording a roll does not. A previous turn's roll does not satisfy this requirement. If all rolls for the current turn are undone, require a roll again. |
| R13 | TODO: The robber must move to a different hex. Show its current hex as unavailable in the robber dialog and prevent confirming it as the destination. Apply this rule to Move robber, recorded rolls of 7, and Play knight. Compare hex identity, since distinct hexes may share the same number and resource. |

## 7. Proposed details to review

These suggestions were introduced during discussion and have not been explicitly
confirmed by the user.

| ID | Proposal |
| --- | --- |
| S1 | Require each player to have a unique colour within a game. |
| S2 | Offer red, blue, white, orange, green, and brown as player colours. |
| S3 | Allow player names and colours to be edited before starting. |
| S4 | Allow players to be removed before starting. |
| S5 | Enable Start Game only when 3–6 players have names and colours. |
| S6 | Show each player in a large card with a name field; colour selection follows the confirmed dialog requirement G9. |
| S7 | Use large, comfortable touch targets. |
| S8 | Superseded by P4: landscape-only orientation is now a confirmed requirement. |
| S9 | Keep the interface easy to use during a game. |
| S10 | Select a player from the right-side list to manage their roads and buildings on the left. |
| S11 | Stable lettered settlement names and separate village/city types are confirmed in B5 and B17. Custom names are excluded by B6. |
| S12 | Record each village's adjacent productive hexes as up to three number/resource pairs, e.g. 6 wood, 9 wheat, 4 brick. Allow the same number in multiple slots because different hexes can share a number. |
| S13 | Display the number/resource pairs as chips underneath each building card. Coastal or desert-adjacent buildings can have fewer than three productive slots. |
| S14 | For every matching unblocked adjacent hex, award one resource for a village and two for a city; show a per-player summary after each roll. |
| S15 | Provide Undo Last Roll to correct accidental entries. Consecutive identical rolls must still be allowed. |
| S16 | Provide a separate robber action outside the number pad to handle rolls of 7 and robber moves caused by knights. |
| S17 | Identify a shared hex once and reuse it across buildings, so moving the robber blocks production for every building touching that hex. |
| S18 | Explore a TV mode with large, readable player names, colours, scores, current turn, latest roll and resource results, robber status, and timer if available. Prefer a display-only view while the iPad remains the controller. |
| S19 | Explore keyboard actions: Tab/Shift+Tab navigate controls, Enter/Space activate the focused button, and Escape cancels dialogs. Preserve visible focus and return focus to the opening control when a dialog closes. |
| S20 | Consider shortcuts N for Next turn, U for Undo last roll, R for Move robber, K for Play knight, and ? for shortcut help. Shortcuts must respect the same availability rules as buttons, ignore held-key repeats, and remain inactive while typing or while another dialog is open. Consider an explicit roll-entry field accepting 2–12 with Enter to confirm; 7 opens the robber dialog before recording. |

## 8. Decisions still to make

- For L7, choose a countdown timer or elapsed-time stopwatch, and whether it measures each turn or the whole game.
- For S18, choose screen mirroring or a separate synchronized TV browser. Mirroring shares the iPad screen; an independent TV view requires a way to connect devices and synchronize game state, which currently stays local to one browser.
- Decide whether to show cumulative resources produced in addition to production per roll. Current hands and resource inventories are excluded by R3.
- Whether to track road connectivity. Longest Road ownership is marked manually under Q5.

The current implementation uses automatic lettered settlement names and numbered hex labels
to distinguish buildings and tiles. Turns advance manually
with Next turn; entering a roll or selecting a player does not advance the turn.
These implementation choices can be revisited.

## 9. Implementation status

- The React/Vite web project and game lobby are implemented. GitHub Pages deployment is configured through GitHub Actions.
- The UI is designed for landscape on iPad; portrait tablet screens show a rotation prompt.
- The lobby supports 3–6 players, editable names, six unique colours, adding and removing players, and dragging players to reorder the list. It starts with three unnamed players and colours already assigned.
- Hold a player's drag handle to reorder. The list supports scrolling while dragging, and the turn order preview updates on drop. Screen-reader adjustment actions also support reordering.
- Drag handles use a 350 ms hold delay. A drop changes order only after movement of at least 12 points; completed gestures clear their animation state to prevent later taps from reusing a previous drop.
- Each player card has an × button to remove that player; removal is disabled when only three players remain.
- Add player is hidden while the on-screen keyboard is open or when six players are present.
- Selecting an occupied colour swaps colours with its current owner, allowing colour changes even when all six colours are in use.
- The colour beside each name opens a dialog. Choosing a colour applies it immediately and closes the dialog. Cancel or tapping the backdrop closes it without changing colours.
- The turn order switch defaults to list order. Randomized mode shuffles once when Start Game is pressed.
- Start Game requires a valid lobby and opens the game tracker in the established turn order.
- New games open in Setup phase. The header shows the active player and placement count; a checklist shows the village and road, the setup round, and the remaining snake-order placements with the current player highlighted. Only the active player can enter pieces, with one village and road allowed per placement.
- Next placement requires both pieces. The last placement uses Start rolling, which switches to Playing with the first player. Normal turns keep the original order. Rolling, robber moves, and city upgrades are unavailable during setup.
- Games already running before setup support was added continue in Playing without being sent back through placement.
- Lobby and game state are saved in this browser's local storage. They remain on this device and are not synchronized across devices.
- The tracker uses the right third for players and the roll pad, and the left two thirds for roads, buildings, and the latest roll summary.
- Selecting a player opens their road counter and buildings. Roads can be added or removed without going below zero.
- Point totals appear beside each player: 1 per village, 2 per city, and 2 for the manually marked Longest Road holder. Scores update with building changes.
- The roads panel has Mark Longest Road, enabled at five roads. Marking another player transfers the bonus. Remove Longest Road clears it, and dropping below five roads clears it automatically.
- Played knights and Largest Army are saved with the game. Existing saved games start with zero knights without losing progress. Knights cannot be entered during setup.
- Play knight confirms the selected player's knight and robber movement together, including newly added hexes. It does not record a roll or advance the turn. The robber panel's Move robber button retains its roll switch and does not add a knight.
- Villages can be added, edited, removed, and upgraded to cities. Cities can be changed back to villages to correct entries. Each building is always named Settlement A, B, etc.; the card displays Village or City separately. Existing numbered labels migrate to letters on load without losing progress. Custom name inputs are removed.
- Settlement letters are maintained separately for each player. Editing, upgrading, or removing a building does not rename the remaining buildings.
- Each building has zero to three distinct adjacent hexes, including desert, displayed as tiles. Productive hexes show a number/resource; deserts show a sand-coloured marker without a number. Hexes can be reused across players' buildings. New hexes are saved with the building; cancelling the editor discards new hexes.
- Add hex offers Desert with no production number. The shared registry allows one desert for 3–4 players or two for 5–6; when full, reuse an existing desert. The same limit applies to hex edits and robber additions. Deserts remain selectable for the robber even if no settlements currently touch them. Untracked hex represents an unspecified location without creating another desert.
- Every opening of the building editor starts a new draft. New villages start with no selected tiles; editing a building starts with its saved tiles. New hex forms clear their number and resource selections.
- Adjacent hexes displays only the current village's selected tiles. Add hex directly suggests saved tiles, filtered by the selected number and resource. Each suggestion shows a larger resource marker and one smaller player-colour marker per neighbouring building, without player or building names. Matching number/resource pairs do not merge distinct physical tiles; selecting a suggestion reuses its identity.
- Hexes with three neighbouring buildings are excluded from new-village suggestions. The save action also prevents a fourth assignment. Cities count as one building; editing an existing building keeps its current hex available. Full hexes remain valid robber targets.
- Tapping an added adjacent hex loads its number and resource into an editor. Save hex stages its changes; Remove from village removes its assignment to this building. Saving the village applies the draft; cancelling discards it. Changes to shared hexes apply to every building using that hex, while removal affects only the edited village.
- Each roll computes every player's production: one resource per matching unblocked hex for a village, two for a city. Previous results remain unchanged when buildings are later edited. Players' hands are not tracked.
- Undo roll restores the previous recorded result. Consecutive identical rolls are allowed.
- The robber panel's Move robber button opens the dialog without recording a 7 by default; the switch can record a 7. Its productive hex choices are sorted by number, followed by deserts. A blocked productive hex suppresses production for all adjacent buildings. Deserts and Untracked hex block no production. Undoing a 7 also restores the previous robber placement unless it was independently moved afterward.
- The robber dialog can add a previously unentered productive hex. Adding selects it in the draft; Record or Move robber saves the new tiles and placement. Cancelling discards the new tiles. Added tiles remain available for future moves and for reuse by buildings.
- Player indicators use coloured avatars throughout the lobby, player lists, production summaries, and hex choices. Hex choices show one small avatar per neighbouring building at the bottom right.
- Next turn advances through the established player order. Selecting a player to edit their buildings is independent of the current turn.
- End game asks for confirmation before clearing the tracker and returning to the configured lobby.
