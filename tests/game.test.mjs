import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyPlayerDrop, choosePlayerColour, lobbyError, PLAYER_COLOURS, rollDice, startGame } from '../src/game.ts';

const players = PLAYER_COLOURS.slice(0, 6).map((colour, index) => ({
  id: 'player-' + index, name: 'Player ' + index, colour: colour.id,
}));

test('automatic rolls use two independent six-sided dice with the usual sum distribution', () => {
  const counts = Array(11).fill(0);
  for (let first = 1; first <= 6; first++) {
    for (let second = 1; second <= 6; second++) {
      const samples = [(first - 0.5) / 6, (second - 0.5) / 6];
      let calls = 0;
      const total = rollDice(() => samples[calls++]);
      assert.equal(calls, 2);
      counts[total - 2]++;
    }
  }
  assert.deepEqual(counts, [1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1]);
});

test('taps and holds without movement preserve the list even if a drop reports another position', () => {
  assert.equal(applyPlayerDrop(players, 0, 3, false), players);
  assert.equal(applyPlayerDrop(players, 2, 0, false), players);
  assert.equal(applyPlayerDrop(players, 2, 2, true), players);
});

test('deliberate drops move the selected player while preserving other players and lobby data', () => {
  const before = structuredClone(players);
  const movedDown = applyPlayerDrop(players, 0, 3, true);
  assert.deepEqual(movedDown, [players[1], players[2], players[3], players[0], players[4], players[5]]);
  assert.deepEqual(applyPlayerDrop(movedDown, 3, 0, true), players);
  assert.deepEqual(players, before);
  for (const [from, to] of [[-1, 2], [0, 6], [2.5, 0]]) {
    assert.equal(applyPlayerDrop(players, from, to, true), players);
  }
});

test('players can change colours even with six players by swapping occupied colours', () => {
  const before = structuredClone(players);
  const changed = choosePlayerColour(players, players[0].id, players[5].colour);
  assert.equal(changed[0].colour, players[5].colour);
  assert.equal(changed[5].colour, players[0].colour);
  assert.equal(lobbyError(changed), null);
  assert.deepEqual(changed.map(({ id, name }) => ({ id, name })), players.map(({ id, name }) => ({ id, name })));
  assert.deepEqual(players, before);
  const unusedColour = choosePlayerColour(players.slice(0, 3), players[0].id, 'green');
  assert.equal(unusedColour[0].colour, 'green');
  assert.equal(lobbyError(unusedColour), null);
});

test('accepts every supported player count and rejects counts outside 3–6', () => {
  for (let count = 3; count <= 6; count++) {
    assert.equal(lobbyError(players.slice(0, count)), null);
  }
  for (const invalid of [[], players.slice(0, 2), [...players, { ...players[0], id: 'extra' }]]) {
    assert.match(lobbyError(invalid), /3–6/);
    assert.throws(() => startGame(invalid, false), /3–6/);
  }
});

test('requires nonblank names and a valid unique colour for every player', () => {
  const valid = players.slice(0, 3);
  assert.match(lobbyError([{ ...valid[0], name: '   ' }, ...valid.slice(1)]), /name/);
  assert.match(lobbyError([{ ...valid[0], colour: 'invalid-colour' }, ...valid.slice(1)]), /colour/);
  assert.match(lobbyError([{ ...valid[0], colour: valid[1].colour }, ...valid.slice(1)]), /different colour/);
  assert.throws(() => startGame([{ ...valid[0], name: '' }, ...valid.slice(1)], true), /name/);
});

test('list mode preserves the chosen order and never requests randomness', () => {
  const reordered = [players[2], players[0], players[1]];
  const game = startGame(reordered, false, () => { throw new Error('Unexpected randomization'); });
  assert.deepEqual(game.players, reordered);
  assert.equal(game.randomized, false);
});

test('random mode keeps all players and creates a stable shuffled game snapshot', () => {
  const input = structuredClone(players);
  const before = structuredClone(input);
  let calls = 0;
  const game = startGame(input, true, () => { calls++; return 0; });
  assert.equal(calls, input.length - 1);
  assert.deepEqual(game.players.map((player) => player.id), [...input.slice(1), input[0]].map((player) => player.id));
  assert.deepEqual(input, before);
  input[0].name = 'Lobby edit';
  assert.deepEqual(game.players.find((player) => player.id === before[0].id), before[0]);
  assert.equal(game.randomized, true);
});

test('a valid random shuffle may keep the original order', () => {
  assert.deepEqual(startGame(players, true, () => 0.999999).players, players);
});

test('trims names in the game snapshot while leaving lobby input untouched', () => {
  const input = [{ ...players[0], name: '  Alice  ' }, ...players.slice(1, 3)];
  assert.equal(startGame(input, false).players[0].name, 'Alice');
  assert.equal(input[0].name, '  Alice  ');
});
