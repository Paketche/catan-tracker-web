import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalizeTurnDuration, validTurnDuration, remainingTurnSeconds } from '../src/timer.ts';
import { createTracker, trackerReducer } from '../src/tracker.ts';

const game = { randomized: false, players: [
  { id: 'alice', name: 'Alice', colour: 'red' },
  { id: 'bob', name: 'Bob', colour: 'blue' },
  { id: 'charlie', name: 'Charlie', colour: 'white' },
] };

function advanceAfterRoll(state) {
  return trackerReducer(trackerReducer(state, { type: 'roll', total: 6 }), { type: 'nextTurn' });
}

test('turn durations use 60–180 seconds in 10-second steps and adapt older lobby settings', () => {
  for (let duration = 60; duration <= 180; duration += 10) assert.equal(validTurnDuration(duration), true);
  for (const value of [0, 30, 65, 190, 120.5, '120', null]) assert.equal(validTurnDuration(value), false);
  assert.equal(normalizeTurnDuration(30), 60);
  assert.equal(normalizeTurnDuration(3600), 180);
  assert.equal(normalizeTurnDuration(124), 120);
  assert.equal(normalizeTurnDuration(125), 130);
  assert.equal(normalizeTurnDuration(undefined), 120);
});

test('countdown uses its deadline after missed ticks or reloads and stops at zero', () => {
  assert.equal(remainingTurnSeconds(150000, 0), 150);
  assert.equal(remainingTurnSeconds(150000, 100001), 50);
  assert.equal(remainingTurnSeconds(150000, 149999), 1);
  assert.equal(remainingTurnSeconds(150000, 150000), 0);
  assert.equal(remainingTurnSeconds(150000, 200000), 0);
});

test('placement is untimed, Start rolling starts the timer, and each next turn resets it', (t) => {
  let now = 100000;
  t.mock.method(Date, 'now', () => now);
  let state = createTracker(game, 90);
  assert.equal(state.turnTimer.deadline, null);
  for (let step = 0; step < game.players.length * 2; step++) {
    assert.equal(state.turnTimer.deadline, null);
    const playerId = state.players[state.turnIndex].id;
    state = trackerReducer(state, { type: 'saveBuilding', id: null, playerId, hexIds: [], newHexes: [] });
    state = trackerReducer(state, { type: 'roads', playerId, amount: 1 });
    state = trackerReducer(state, { type: 'nextTurn' });
  }
  assert.equal(state.phase, 'playing');
  assert.equal(state.turnTimer.deadline, 190000);
  const before = state;
  state = trackerReducer(state, { type: 'acknowledgeTurnTimer' });
  assert.equal(state, before);
  now = 195000;
  state = trackerReducer(state, { type: 'acknowledgeTurnTimer' });
  assert.equal(state.turnTimer.acknowledged, true);
  assert.equal(state.turnIndex, 0);
  assert.equal(state.turnNumber, 1);
  assert.equal(state.turnTimer.deadline, 190000);
  state = JSON.parse(JSON.stringify(state));
  assert.equal(state.turnTimer.acknowledged, true);
  for (let turn = 0; turn < game.players.length; turn++) {
    now += 1000;
    state = advanceAfterRoll(state);
    assert.equal(state.turnTimer.deadline, now + 90000);
    assert.equal(state.turnTimer.acknowledged, false);
  }
  assert.equal(state.turnIndex, 0);
  assert.equal(state.turnNumber, 4);
});

test('unrelated game actions preserve the timer and older games remain playable', (t) => {
  t.mock.method(Date, 'now', () => 100000);
  let state = { ...createTracker(game, 60), phase: 'playing' };
  state = advanceAfterRoll(state);
  const timer = state.turnTimer;
  state = trackerReducer(state, { type: 'roll', total: 6 });
  state = trackerReducer(state, { type: 'roads', playerId: 'alice', amount: 1 });
  assert.equal(state.turnTimer, timer);
  delete state.turnTimer;
  assert.equal(trackerReducer(state, { type: 'nextTurn' }).turnTimer, undefined);
  assert.equal(createTracker(game, -1).turnTimer.durationSeconds, 120);
});

test('pause preserves precise remaining time through reloads and resumes without counting paused time', (t) => {
  let now = 100000;
  t.mock.method(Date, 'now', () => now);
  let state = advanceAfterRoll({ ...createTracker(game, 90), phase: 'playing' });
  now = 110125;
  state = trackerReducer(state, { type: 'toggleTurnTimer' });
  assert.equal(state.turnTimer.pausedRemainingMs, 79875);
  assert.equal(state.turnNumber, 2);
  state = JSON.parse(JSON.stringify(state));
  now = 240000;
  assert.equal(trackerReducer(state, { type: 'acknowledgeTurnTimer' }), state);
  state = trackerReducer(state, { type: 'toggleTurnTimer' });
  assert.equal(state.turnTimer.pausedRemainingMs, undefined);
  assert.equal(state.turnTimer.deadline, 319875);
  assert.equal(remainingTurnSeconds(state.turnTimer.deadline, now), 80);
  now = 320000;
  assert.equal(trackerReducer(state, { type: 'toggleTurnTimer' }), state);
});

test('each new turn clears pause and resets the timer; setup timers cannot be paused', (t) => {
  t.mock.method(Date, 'now', () => 100000);
  const setup = createTracker(game);
  assert.equal(trackerReducer(setup, { type: 'toggleTurnTimer' }), setup);
  let state = advanceAfterRoll({ ...setup, phase: 'playing' });
  state = trackerReducer(state, { type: 'toggleTurnTimer' });
  assert.equal(state.turnTimer.pausedRemainingMs, 120000);
  state = advanceAfterRoll(state);
  assert.equal(state.turnTimer.pausedRemainingMs, undefined);
  assert.equal(state.turnTimer.deadline, 220000);
  assert.equal(state.turnTimer.acknowledged, false);
});
