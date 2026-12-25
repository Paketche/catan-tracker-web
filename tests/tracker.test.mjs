import assert from 'node:assert/strict';
import { test } from 'node:test';
import { adjacentHexes, adjacentHexLabel, calculatePoints, calculateProduction, createTracker, currentTurnRoll, emptyResources, ensureRobberStart, ensureVillageIndexes, existingHexSuggestions, hexNeighbours, nextAvailableHexNumber, placementOrder, placementProgress, robberHexChoices, trackerReducer } from '../src/tracker.ts';

const game = { randomized: false, players: [
  { id: 'alice', name: 'Alice', colour: 'red' },
  { id: 'bob', name: 'Bob', colour: 'blue' },
  { id: 'charlie', name: 'Charlie', colour: 'white' },
] };
const wood = { id: 'hex-1', label: 'Forest', number: 6, resource: 'wood' };
const wheat = { id: 'hex-2', label: 'Fields', number: 9, resource: 'wheat' };
const moreWood = { id: 'hex-3', label: 'Other forest', number: 6, resource: 'wood' };
const desert = { id: 'hex-10', label: 'Desert', number: null, resource: 'desert' };

test('dice mode defaults to manual and an automatic game keeps its setting after reload and turn advancement', () => {
  assert.equal(createTracker(game).automaticRolls, false);
  const saved = JSON.parse(JSON.stringify(createTracker(game, 120, true)));
  assert.equal(saved.automaticRolls, true);
  const rolled = trackerReducer({ ...saved, phase: 'playing' }, { type: 'roll', total: 6 });
  const next = trackerReducer(rolled, { type: 'nextTurn' });
  assert.equal(next.automaticRolls, true);
  assert.equal(next.turnNumber, 2);
});

test('new games start the robber on a reusable desert and allocate the next tile identifier correctly', () => {
  for (const count of [3, 4, 5, 6]) {
    const players = Array.from({ length: count }, (_, i) => ({ id: 'p' + i, name: 'Player ' + i, colour: 'red' }));
    let state = createTracker({ players, randomized: false });
    const initial = state.hexes.find((hex) => hex.id === state.robberHexId);
    assert.equal(initial.resource, 'desert');
    assert.equal(initial.number, null);
    assert.equal(state.hexes.length, count >= 5 ? 2 : 1);
    assert.equal(state.nextHexId, count >= 5 ? 3 : 2);
    assert.equal(nextAvailableHexNumber(state.hexes, state.nextHexId), count >= 5 ? 3 : 2);
    assert.equal(robberHexChoices(state)[0], initial);
    assert.equal(existingHexSuggestions(state, [], null, 'desert')[0].hex, initial);
    state = addBuilding(state, players[0].id, [initial.id]);
    assert.equal(state.buildings[0].hexIds[0], initial.id);
    assert.equal(state.hexes.length, count >= 5 ? 2 : 1);
  }
});

test('older untracked robber starts migrate once, reusing deserts and preserving known positions', () => {
  const legacy = { ...playingTracker(game), hexes: [wood], nextHexId: 1 };
  delete legacy.robberStartInitialized;
  const migrated = ensureRobberStart(legacy);
  assert.equal(migrated.robberHexId, 'hex-2');
  assert.equal(migrated.hexes[1].resource, 'desert');
  assert.equal(migrated.nextHexId, 3);
  assert.equal(ensureRobberStart(migrated), migrated);
  const reused = ensureRobberStart({ ...legacy, hexes: [wood, desert] });
  assert.equal(reused.robberHexId, desert.id);
  assert.equal(reused.hexes.length, 2);
  const tracked = ensureRobberStart({ ...legacy, robberHexId: wood.id });
  assert.equal(tracked.robberHexId, wood.id);
  assert.equal(tracked.hexes.length, 2);
  const deliberatelyUntracked = trackerReducer({ ...migrated, phase: 'playing' }, { type: 'robber', hexId: null, recordSeven: false });
  assert.equal(ensureRobberStart(deliberatelyUntracked).robberHexId, null);
});

test('current-turn rolls reset on advancement without losing history or reappearing on the next round', () => {
  let state = playingTracker(game);
  assert.equal(currentTurnRoll(state), undefined);
  state = trackerReducer(state, { type: 'roll', total: 6 });
  const first = currentTurnRoll(state);
  assert.equal(first.turnNumber, 1);
  state = trackerReducer(state, { type: 'roll', total: 8 });
  assert.equal(currentTurnRoll(state).total, 8);
  state = trackerReducer(state, { type: 'undoRoll' });
  assert.equal(currentTurnRoll(state), first);
  state = trackerReducer(state, { type: 'nextTurn' });
  assert.equal(currentTurnRoll(state), undefined);
  assert.deepEqual(state.rolls, [first]);
  state = trackerReducer(state, { type: 'roll', total: 9 });
  assert.equal(currentTurnRoll(state).playerId, 'bob');
  assert.equal(currentTurnRoll(state).turnNumber, 2);
  assert.equal(currentTurnRoll(JSON.parse(JSON.stringify(state))).total, 9);
  state = trackerReducer(state, { type: 'undoRoll' });
  assert.equal(currentTurnRoll(state), undefined);
  assert.equal(trackerReducer(state, { type: 'nextTurn' }), state);
  state = trackerReducer(state, { type: 'roll', total: 5 });
  state = trackerReducer(state, { type: 'nextTurn' });
  state = trackerReducer(state, { type: 'roll', total: 4 });
  state = trackerReducer(state, { type: 'nextTurn' });
  assert.equal(state.players[state.turnIndex].id, 'alice');
  assert.equal(currentTurnRoll(state), undefined);
  state = trackerReducer(state, { type: 'roll', total: 7 });
  assert.equal(currentTurnRoll(state).total, 7);
  assert.equal(currentTurnRoll(state).turnNumber, 4);
});

test('historical rolls without turn metadata are kept without displaying them as current', () => {
  let state = playingTracker(game);
  state = trackerReducer(state, { type: 'roll', total: 6 });
  delete state.rolls[0].turnNumber;
  assert.equal(currentTurnRoll(state), undefined);
  assert.equal(state.rolls.length, 1);
});

test('a current-turn roll is required; prior rolls, robber moves, and knights do not unlock advancement', () => {
  for (const total of [6, 7]) {
    let state = preparedGame();
    const unrolled = state;
    assert.equal(trackerReducer(state, { type: 'nextTurn' }), state);
    state = trackerReducer(state, { type: 'robber', hexId: wood.id, recordSeven: false });
    assert.equal(trackerReducer(state, { type: 'nextTurn' }), state);
    state = trackerReducer(state, { type: 'playKnight', playerId: 'alice', hexId: wheat.id });
    assert.equal(state.knights.alice, 1);
    assert.equal(trackerReducer(state, { type: 'nextTurn' }), state);
    assert.equal(state.turnNumber, unrolled.turnNumber);
    assert.equal(state.turnTimer, unrolled.turnTimer);
    state = trackerReducer(state, { type: 'roll', total });
    state = trackerReducer(state, { type: 'nextTurn' });
    assert.equal(state.turnIndex, 1);
    assert.equal(state.turnNumber, 2);
    assert.equal(state.rolls.length, 1);
    assert.equal(trackerReducer(state, { type: 'nextTurn' }), state);
    state = trackerReducer(state, { type: 'roll', total: 8 });
    state = trackerReducer(state, { type: 'undoRoll' });
    assert.equal(state.rolls.length, 1);
    assert.equal(trackerReducer(state, { type: 'nextTurn' }), state);
  }
});

test('deserts cannot be added through villages, robber moves, or knight cards', () => {
  for (const count of [3, 4, 5, 6]) {
    const players = Array.from({ length: count }, (_, index) => ({ id: 'p' + index, name: 'Player ' + index, colour: 'red' }));
    // Even a legacy registry with missing deserts cannot create them through actions.
    const state = playingTracker({ randomized: false, players });
    assert.equal(addBuilding(state, players[0].id, [desert.id], [desert]), state);
    assert.equal(trackerReducer(state, { type: 'robber', hexId: desert.id, recordSeven: false, newHexes: [desert] }), state);
    assert.equal(trackerReducer(state, { type: 'playKnight', playerId: players[0].id, hexId: desert.id, newHexes: [desert] }), state);
  }
});

test('saved games gain missing deserts without moving the robber or colliding with tile identifiers', () => {
  for (const count of [3, 4, 5, 6]) {
    const players = Array.from({ length: count }, (_, index) => ({ id: 'p' + index, name: 'Player ' + index, colour: 'red' }));
    const original = { ...playingTracker({ randomized: false, players }), hexes: [wood, desert], nextHexId: 1, robberHexId: wood.id };
    const migrated = ensureRobberStart(original);
    assert.equal(migrated.hexes.filter((hex) => hex.resource === 'desert').length, count >= 5 ? 2 : 1);
    assert.equal(migrated.robberHexId, wood.id);
    assert.equal(migrated.hexes[0], wood);
    assert.equal(migrated.hexes[1], desert);
    assert.equal(new Set(migrated.hexes.map((hex) => hex.id)).size, migrated.hexes.length);
    assert.equal(ensureRobberStart(migrated), migrated);
    const withoutDeserts = ensureRobberStart({ ...original, hexes: [wood], robberHexId: null });
    assert.equal(withoutDeserts.hexes.filter((hex) => hex.resource === 'desert').length, count >= 5 ? 2 : 1);
    assert.equal(withoutDeserts.robberHexId, null);
  }
});

test('deserts can be shared and upgraded but produce and block no resources', () => {
  let state = addBuilding({ ...playingTracker(game), hexes: [desert] }, 'alice', [desert.id, wood.id], [wood]);
  state = addBuilding(state, 'bob', [desert.id]);
  state = trackerReducer(state, { type: 'buildingKind', id: state.buildings[1].id, kind: 'city' });
  state = trackerReducer(state, { type: 'robber', hexId: desert.id, recordSeven: false });
  state = trackerReducer(state, { type: 'roll', total: 6 });
  assert.equal(state.rolls.at(-1).production.alice.wood, 1);
  assert.deepEqual(state.rolls.at(-1).production.bob, emptyResources());
  assert.deepEqual(state.rolls.at(-1).blockedProduction.alice, emptyResources());
  assert.deepEqual(state.rolls.at(-1).blockedProduction.bob, emptyResources());
  assert.equal(hexNeighbours(state, desert.id).length, 2);
  assert.deepEqual(existingHexSuggestions(state, [], null, 'desert').map(({ hex }) => hex.id), [desert.id]);
  state = addBuilding(state, 'charlie', [desert.id]);
  assert.equal(existingHexSuggestions(state, [], null, 'desert').length, 0);
  assert.equal(addBuilding(state, 'alice', [desert.id]), state);
  assert.deepEqual(robberHexChoices(state).map((hex) => hex.id), [wood.id, desert.id]);
  const restored = ensureVillageIndexes(JSON.parse(JSON.stringify(state)));
  assert.equal(restored.hexes.find((hex) => hex.id === desert.id).number, null);
  assert.equal(restored.robberHexId, desert.id);
});

test('desert identities are fixed and numbered deserts are rejected', () => {
  let state = addBuilding({ ...playingTracker(game), hexes: [desert] }, 'alice', [desert.id, wood.id], [wood]);
  const building = state.buildings[0];
  const update = (updatedHexes) => trackerReducer(state, { type: 'saveBuilding', id: building.id, playerId: 'alice', hexIds: building.hexIds, newHexes: [], updatedHexes });
  assert.equal(update([{ ...wood, resource: 'desert', number: null }]), state);
  assert.equal(update([{ ...desert, number: 8 }]), state);
  assert.equal(update([{ ...desert, resource: 'wood', number: 8 }]), state);
  assert.equal(update([{ ...desert, resource: 'wood', number: 8 }, { ...wood, resource: 'desert', number: null }]), state);
  const changed = update([{ ...wood, resource: 'brick', number: 8 }]);
  assert.equal(changed.hexes.find((hex) => hex.id === wood.id).resource, 'brick');
  assert.equal(changed.hexes.find((hex) => hex.id === desert.id).resource, 'desert');
  const initial = playingTracker(game);
  assert.equal(addBuilding(initial, 'alice', [desert.id], [{ ...desert, number: 6 }]), initial);
});

function knights(state, playerId, amount = 1) {
  return trackerReducer(state, { type: 'knights', playerId, amount });
}

test('playing a knight commits its robber move and count together without recording a roll', () => {
  let state = preparedGame();
  state = trackerReducer(state, { type: 'robber', hexId: wood.id, recordSeven: true });
  state = knights(knights(state, 'bob'), 'bob');
  const played = trackerReducer(state, { type: 'playKnight', playerId: 'bob', hexId: wheat.id });
  assert.equal(played.knights.bob, 3);
  assert.equal(played.knights.alice, 0);
  assert.equal(played.largestArmyPlayerId, 'bob');
  assert.equal(played.robberHexId, wheat.id);
  assert.equal(played.robberSourceRollId, null);
  assert.deepEqual(played.rolls, state.rolls);
  assert.equal(played.nextRollId, state.nextRollId);
  assert.equal(played.turnIndex, state.turnIndex);
  const undone = trackerReducer(played, { type: 'undoRoll' });
  assert.equal(undone.robberHexId, wheat.id);
  assert.equal(undone.knights.bob, 3);
  const newTile = { id: 'hex-99', label: 'New', number: 8, resource: 'sheep' };
  const added = trackerReducer(played, { type: 'playKnight', playerId: 'alice', hexId: newTile.id, newHexes: [newTile] });
  assert.equal(added.knights.alice, 1);
  assert.equal(added.robberHexId, newTile.id);
  assert.ok(added.hexes.some((hex) => hex.id === newTile.id));
  const desert = trackerReducer(added, { type: 'playKnight', playerId: 'alice', hexId: null });
  assert.equal(desert.robberHexId, null);
  assert.equal(desert.knights.alice, 2);
});

test('robber moves require a different tile, including rolls of 7 and knight cards', () => {
  let state = trackerReducer(preparedGame(), { type: 'robber', hexId: wood.id, recordSeven: false });
  for (const recordSeven of [false, true]) {
    assert.equal(trackerReducer(state, { type: 'robber', hexId: wood.id, recordSeven }), state);
  }
  assert.equal(trackerReducer(state, { type: 'playKnight', playerId: 'alice', hexId: wood.id }), state);
  state = trackerReducer(state, { type: 'roll', total: 7 });
  const sourceRollId = currentTurnRoll(state).id;
  assert.equal(trackerReducer(state, { type: 'robber', hexId: wood.id, recordSeven: false, sourceRollId }), state);
  const moved = trackerReducer(state, { type: 'robber', hexId: wheat.id, recordSeven: false, sourceRollId });
  assert.equal(moved.robberHexId, wheat.id);
  assert.equal(moved.rolls.length, state.rolls.length);
  assert.equal(trackerReducer(moved, { type: 'undoRoll' }).robberHexId, wood.id);
});

test('invalid knight moves leave robber, counts, and hexes unchanged', () => {
  const state = preparedGame();
  assert.equal(trackerReducer(state, { type: 'playKnight', playerId: 'alice', hexId: 'missing' }), state);
  assert.equal(trackerReducer(state, { type: 'playKnight', playerId: 'missing', hexId: null }), state);
  assert.equal(trackerReducer(state, { type: 'playKnight', playerId: 'alice', hexId: 'hex-99', newHexes: [{ ...wood, id: 'hex-99', number: 7 }] }), state);
  const setup = createTracker(game);
  assert.equal(trackerReducer(setup, { type: 'playKnight', playerId: 'alice', hexId: null }), setup);
});

test('Largest Army starts at three played knights and adds two points alongside buildings and Longest Road', () => {
  let state = addBuilding(playingTracker(game), 'alice', [], []);
  state = trackerReducer(state, { type: 'roads', playerId: 'alice', amount: 5 });
  state = trackerReducer(state, { type: 'longestRoad', playerId: 'alice' });
  state = knights(knights(state, 'alice'), 'alice');
  assert.equal(state.knights.alice, 2);
  assert.equal(state.largestArmyPlayerId, null);
  assert.equal(calculatePoints(state).alice.total, 3);
  state = knights(state, 'alice');
  assert.equal(state.largestArmyPlayerId, 'alice');
  assert.equal(calculatePoints(state).alice.largestArmyPoints, 2);
  assert.equal(calculatePoints(state).alice.total, 5);
});

test('the army holder retains ties, loses to a higher count, and corrections recalculate the bonus', () => {
  let state = playingTracker(game);
  for (let i = 0; i < 3; i++) state = knights(state, 'alice');
  for (let i = 0; i < 3; i++) state = knights(state, 'bob');
  assert.equal(state.largestArmyPlayerId, 'alice');
  state = knights(state, 'bob');
  assert.equal(state.largestArmyPlayerId, 'bob');
  assert.equal(calculatePoints(state).alice.largestArmyPoints, 0);
  assert.equal(calculatePoints(state).bob.largestArmyPoints, 2);
  state = knights(state, 'bob', -1);
  assert.equal(state.largestArmyPlayerId, 'bob');
  state = knights(state, 'bob', -1);
  assert.equal(state.largestArmyPlayerId, 'alice');
  state = knights(state, 'alice', -1);
  assert.equal(state.largestArmyPlayerId, null);
  assert.equal(calculatePoints(state).alice.largestArmyPoints, 0);
});

test('correcting the holder to below tied eligible leaders leaves Largest Army unclaimed', () => {
  let state = playingTracker(game);
  for (const playerId of ['alice', 'bob', 'charlie']) {
    for (let i = 0; i < 3; i++) state = knights(state, playerId);
  }
  state = knights(state, 'alice', -1);
  assert.equal(state.largestArmyPlayerId, null);
  state = knights(state, 'charlie');
  assert.equal(state.largestArmyPlayerId, 'charlie');
});

test('knight controls reject setup and invalid entries, never become negative, and preserve saved games', () => {
  const setup = createTracker(game);
  assert.equal(knights(setup, 'alice'), setup);
  const playing = playingTracker(game);
  assert.equal(knights(playing, 'missing'), playing);
  assert.equal(knights(playing, 'alice', 0.5), playing);
  assert.equal(knights(playing, 'alice', 3), playing);
  assert.equal(knights(playing, 'alice', -1).knights.alice, 0);
  const legacy = preparedGame();
  delete legacy.knights; delete legacy.largestArmyPlayerId;
  const migrated = ensureVillageIndexes(legacy);
  assert.deepEqual(migrated.knights, { alice: 0, bob: 0, charlie: 0 });
  assert.equal(migrated.largestArmyPlayerId, null);
  assert.deepEqual(migrated.buildings, legacy.buildings);
  assert.deepEqual(migrated.roads, legacy.roads);
  const restored = ensureVillageIndexes(JSON.parse(JSON.stringify(knights(knights(knights(migrated, 'alice'), 'alice'), 'alice'))));
  assert.equal(restored.knights.alice, 3);
  assert.equal(restored.largestArmyPlayerId, 'alice');
});

test('visible hex labels are scoped to the building rather than the shared tile identifier', () => {
  assert.equal(adjacentHexLabel(['hex-90', 'hex-12'], 'hex-12'), 'Hex 2');
  assert.equal(adjacentHexLabel(['hex-12'], 'hex-12'), 'Hex 1');
  assert.equal(adjacentHexLabel(['hex-90'], 'hex-12'), null);
});

test('a fresh village displays no hexes from previous villages, while editing shows only its own hexes', () => {
  const state = preparedGame();
  assert.equal(state.hexes.length, 3);
  assert.deepEqual(adjacentHexes(state.hexes, []), []);
  assert.deepEqual(adjacentHexes(state.hexes, state.buildings[1].hexIds).map((hex) => hex.id), [wood.id]);
  assert.deepEqual(adjacentHexes(state.hexes, [wheat.id, wood.id]).map((hex) => hex.id), [wheat.id, wood.id]);
});

test('identical production tiles remain distinct suggestions identified by their neighbouring players', () => {
  const first = { id: 'hex-1', label: 'Hex 1', number: 8, resource: 'sheep' };
  const second = { ...first, id: 'hex-2', label: 'Hex 2' };
  const other = { id: 'hex-3', label: 'Hex 3', number: 6, resource: 'wood' };
  let state = addBuilding(playingTracker(game), 'alice', [first.id], [first]);
  state = addBuilding(state, 'charlie', [first.id]);
  state = addBuilding(state, 'bob', [second.id], [second]);
  state = addBuilding(state, 'bob', [other.id], [other]);
  const suggestions = existingHexSuggestions(state, [], 8, 'sheep');
  assert.deepEqual(suggestions.map(({ hex }) => hex.id), [first.id, second.id]);
  assert.deepEqual(suggestions[0].neighbours.map(({ player }) => player.colour), ['red', 'white']);
  assert.equal(suggestions[0].neighbours[0].buildings.length, 1);
  assert.deepEqual(suggestions[0].neighbours.flatMap(({ player, buildings }) => buildings.map(() => player.colour)), ['red', 'white']);
  assert.deepEqual(suggestions[1].neighbours.map(({ player }) => player.colour), ['blue']);
  assert.deepEqual(existingHexSuggestions(state, [first.id], 8, 'sheep').map(({ hex }) => hex.id), [second.id]);
  assert.deepEqual(existingHexSuggestions(state, [], null, null).map(({ hex }) => hex.number), [6, 8, 8]);
  const reused = addBuilding(state, 'bob', [first.id]);
  assert.equal(reused.hexes.length, state.hexes.length);
  assert.equal(calculateProduction(reused, 8).bob.sheep, 2);
  const blocked = trackerReducer(reused, { type: 'robber', hexId: first.id, recordSeven: false });
  assert.equal(calculateProduction(blocked, 8).bob.sheep, 1);
  assert.equal(calculateProduction(blocked, 8).alice.sheep, 0);
});

test('three buildings fill a hex even for one player, while cities occupy only one corner', () => {
  let state = addBuilding(playingTracker(game), 'alice', [wood.id], [wood]);
  state = addBuilding(state, 'alice', [wood.id]);
  assert.equal(existingHexSuggestions(state, [], 6, 'wood').length, 1);
  state = trackerReducer(state, { type: 'buildingKind', id: state.buildings[0].id, kind: 'city' });
  assert.equal(existingHexSuggestions(state, [], 6, 'wood').length, 1);
  state = addBuilding(state, 'alice', [wood.id]);
  assert.deepEqual(existingHexSuggestions(state, [], 6, 'wood'), []);
  assert.deepEqual(hexNeighbours(state, wood.id).flatMap(({ player, buildings }) => buildings.map(() => player.colour)), ['red', 'red', 'red']);
  assert.equal(addBuilding(state, 'bob', [wood.id]), state);
  assert.deepEqual(robberHexChoices(state).map((hex) => hex.id), [wood.id]);
  const own = state.buildings[0];
  assert.equal(existingHexSuggestions(state, [], 6, 'wood', own.id).length, 1);
  const removed = trackerReducer(state, { type: 'removeBuilding', id: own.id });
  assert.equal(existingHexSuggestions(removed, [], 6, 'wood').length, 1);
  assert.equal(addBuilding(removed, 'bob', [wood.id]).buildings.length, 3);
});

test('robber choices sort by number, keep distinct matching tiles, and include each shared tile once', () => {
  const extra = { id: 'hex-4', label: 'Hex 4', number: 12, resource: 'ore' };
  const lower = { id: 'hex-5', label: 'Hex 5', number: 4, resource: 'brick' };
  const unused = { id: 'hex-6', label: 'Hex 6', number: 3, resource: 'sheep' };
  const state = { ...preparedGame(), hexes: [extra, wheat, wood, moreWood, lower, unused],
    buildings: [
      { id: 'a', playerId: 'alice', kind: 'village', hexIds: [extra.id, wood.id, lower.id] },
      { id: 'b', playerId: 'bob', kind: 'city', hexIds: [wood.id, wheat.id, moreWood.id] },
    ] };
  const before = structuredClone(state.hexes);
  assert.deepEqual(robberHexChoices(state).map((hex) => hex.number), [4, 6, 6, 9, 12]);
  assert.equal(robberHexChoices(state).filter((hex) => hex.id === wood.id).length, 1);
  assert.deepEqual(robberHexChoices({ ...state, robberHexId: unused.id }).map((hex) => hex.number), [3, 4, 6, 6, 9, 12]);
  assert.deepEqual(state.hexes, before);
});

test('removing a draft hex frees its number without colliding with remaining or saved hexes', () => {
  const saved = [{ id: 'hex-1' }];
  const draft = [{ id: 'hex-2' }, { id: 'hex-3' }];
  assert.equal(nextAvailableHexNumber([...saved, ...draft], 2), 4);
  assert.equal(nextAvailableHexNumber([...saved, ...draft.filter((hex) => hex.id !== 'hex-2')], 2), 2);
  assert.equal(nextAvailableHexNumber(saved, 2), 2);
  assert.equal(nextAvailableHexNumber([]), 1);
});

function playingTracker(game) {
  const state = createTracker(game);
  // Isolate production and tile-editing fixtures from the default setup desert.
  return { ...state, phase: 'playing', placementStep: state.players.length * 2, hexes: [], robberHexId: null, nextHexId: 1 };
}

function addBuilding(state, playerId, hexIds, newHexes = []) {
  return trackerReducer(state, { type: 'saveBuilding', id: null, playerId, hexIds, newHexes });
}

test('setup proceeds forward then backward, requiring exactly one village and road per placement', () => {
  let state = createTracker(game);
  const expected = ['alice', 'bob', 'charlie', 'charlie', 'bob', 'alice'];
  assert.deepEqual(placementOrder(game.players), expected);
  for (const playerId of expected) {
    assert.equal(state.phase, 'placement');
    assert.equal(state.players[state.turnIndex].id, playerId);
    assert.equal(placementProgress(state).ready, false);
    assert.equal(trackerReducer(state, { type: 'nextTurn' }), state);
    assert.equal(trackerReducer(state, { type: 'roll', total: 6 }), state);
    assert.equal(trackerReducer(state, { type: 'robber', hexId: null, recordSeven: true }), state);
    const other = state.players.find((player) => player.id !== playerId).id;
    assert.equal(addBuilding(state, other, []), state);
    assert.equal(trackerReducer(state, { type: 'roads', playerId: other, amount: 1 }), state);
    state = addBuilding(state, playerId, []);
    assert.equal(placementProgress(state).villagePlaced, true);
    assert.equal(trackerReducer(state, { type: 'nextTurn' }), state);
    assert.equal(addBuilding(state, playerId, []), state);
    const village = state.buildings.at(-1);
    assert.equal(trackerReducer(state, { type: 'buildingKind', id: village.id, kind: 'city' }), state);
    state = trackerReducer(state, { type: 'roads', playerId, amount: 1 });
    assert.equal(placementProgress(state).ready, true);
    assert.equal(trackerReducer(state, { type: 'roads', playerId, amount: 1 }), state);
    state = trackerReducer(state, { type: 'nextTurn' });
  }
  assert.equal(state.phase, 'playing');
  assert.equal(state.turnIndex, 0);
  assert.equal(state.turnNumber, 1);
  assert.equal(state.placementStep, 6);
  for (const player of game.players) {
    assert.equal(state.roads[player.id], 1);
    assert.equal(state.buildings.filter((building) => building.playerId === player.id).length, 2);
    assert.equal(calculatePoints(state)[player.id].total, 2);
  }
  state = trackerReducer(state, { type: 'roll', total: 6 });
  assert.equal(state.rolls[0].playerId, 'alice');
  for (const playerId of ['alice', 'bob', 'charlie', 'alice', 'bob']) {
    assert.equal(state.players[state.turnIndex].id, playerId);
    if (!currentTurnRoll(state)) state = trackerReducer(state, { type: 'roll', total: 6 });
    state = trackerReducer(state, { type: 'nextTurn' });
  }
  assert.deepEqual(state.players.map((player) => player.id), game.players.map((player) => player.id));
});

test('six-player setup gives the last player consecutive placements and finishes with the first player', () => {
  const players = ['red', 'blue', 'white', 'orange', 'green', 'brown'].map((colour, index) => ({ id: 'p' + index, name: 'Player ' + index, colour }));
  let state = createTracker({ players, randomized: true });
  const expected = ['p0', 'p1', 'p2', 'p3', 'p4', 'p5', 'p5', 'p4', 'p3', 'p2', 'p1', 'p0'];
  assert.deepEqual(placementOrder(players), expected);
  for (const playerId of expected) {
    assert.equal(state.players[state.turnIndex].id, playerId);
    state = addBuilding(state, playerId, []);
    state = trackerReducer(state, { type: 'roads', playerId, amount: 1 });
    state = trackerReducer(state, { type: 'nextTurn' });
  }
  assert.equal(state.phase, 'playing');
  assert.equal(state.players[state.turnIndex].id, 'p0');
});

test('correcting a placement makes it incomplete until the missing piece is restored', () => {
  let state = addBuilding(createTracker(game), 'alice', []);
  state = trackerReducer(state, { type: 'roads', playerId: 'alice', amount: 1 });
  assert.equal(placementProgress(state).ready, true);
  state = trackerReducer(state, { type: 'removeBuilding', id: state.buildings[0].id });
  assert.equal(placementProgress(state).ready, false);
  assert.equal(trackerReducer(state, { type: 'nextTurn' }), state);
  state = addBuilding(state, 'alice', []);
  assert.equal(placementProgress(state).ready, true);
});

function preparedGame() {
  let state = addBuilding(playingTracker(game), 'alice', [wood.id, wheat.id, moreWood.id], [wood, wheat, moreWood]);
  state = addBuilding(state, 'bob', [wood.id]);
  state = trackerReducer(state, { type: 'buildingKind', id: state.buildings[1].id, kind: 'city' });
  return state;
}

test('village and city points follow building changes without double-counting upgrades', () => {
  let state = addBuilding(playingTracker(game), 'alice', []);
  state = addBuilding(state, 'alice', []);
  assert.equal(calculatePoints(state).alice.total, 2);
  assert.equal(calculatePoints(state).bob.total, 0);
  const id = state.buildings[0].id;
  state = trackerReducer(state, { type: 'buildingKind', id, kind: 'city' });
  assert.deepEqual(calculatePoints(state).alice, { villagePoints: 1, cityPoints: 2, longestRoadPoints: 0, largestArmyPoints: 0, total: 3 });
  state = trackerReducer(state, { type: 'buildingKind', id, kind: 'village' });
  assert.equal(calculatePoints(state).alice.total, 2);
  state = trackerReducer(state, { type: 'removeBuilding', id });
  assert.equal(calculatePoints(state).alice.total, 1);
});

test('Longest Road contributes exactly two points to its eligible holder', () => {
  let state = preparedGame();
  state = trackerReducer(state, { type: 'roads', playerId: 'alice', amount: 4 });
  assert.equal(calculatePoints(state).alice.longestRoadPoints, 0);
  assert.equal(trackerReducer(state, { type: 'longestRoad', playerId: 'alice' }), state);
  state = trackerReducer(state, { type: 'roads', playerId: 'alice', amount: 1 });
  assert.equal(calculatePoints(state).alice.longestRoadPoints, 0);
  state = trackerReducer(state, { type: 'longestRoad', playerId: 'alice' });
  assert.equal(calculatePoints(state).alice.longestRoadPoints, 2);
  assert.equal(calculatePoints(state).alice.total, 3);
  assert.equal(calculatePoints(state).bob.longestRoadPoints, 0);
  state = trackerReducer(state, { type: 'roads', playerId: 'alice', amount: -1 });
  assert.equal(calculatePoints(state).alice.longestRoadPoints, 0);
  assert.equal(state.longestRoadPlayerId, null);
  state = trackerReducer(state, { type: 'roads', playerId: 'alice', amount: 1 });
  assert.equal(calculatePoints(state).alice.longestRoadPoints, 0);
});

test('manually marking Longest Road transfers its bonus to just one holder', () => {
  let state = preparedGame();
  state = trackerReducer(state, { type: 'roads', playerId: 'alice', amount: 7 });
  state = trackerReducer(state, { type: 'roads', playerId: 'bob', amount: 5 });
  state = trackerReducer(state, { type: 'longestRoad', playerId: 'alice' });
  assert.equal(calculatePoints(state).alice.total, 3);
  state = trackerReducer(state, { type: 'longestRoad', playerId: 'bob' });
  assert.equal(calculatePoints(state).alice.total, 1);
  assert.equal(calculatePoints(state).bob.total, 4);
  assert.equal(state.longestRoadPlayerId, 'bob');
  assert.equal(trackerReducer(state, { type: 'longestRoad', playerId: 'missing' }), state);
  state = trackerReducer(state, { type: 'longestRoad', playerId: null });
  assert.equal(calculatePoints(state).bob.total, 2);
  assert.equal(state.longestRoadPlayerId, null);
});

test('a roll awards resources from every matching village and city, including repeated numbers', () => {
  const state = preparedGame();
  const six = calculateProduction(state, 6);
  assert.deepEqual(six.alice, { ...emptyResources(), wood: 2 });
  assert.deepEqual(six.bob, { ...emptyResources(), wood: 2 });
  assert.deepEqual(six.charlie, emptyResources());
  const nine = calculateProduction(state, 9);
  assert.equal(nine.alice.wheat, 1);
  assert.equal(nine.bob.wheat, 0);
  assert.deepEqual(calculateProduction(state, 12).alice, emptyResources());
});

test('upgrading preserves the building identity and adjacent tiles and doubles its production', () => {
  let state = preparedGame();
  const before = structuredClone(state.buildings[0]);
  state = trackerReducer(state, { type: 'buildingKind', id: before.id, kind: 'city' });
  assert.deepEqual(state.buildings[0], { ...before, kind: 'city', label: 'Settlement A' });
  assert.equal(calculateProduction(state, 6).alice.wood, 4);
  state = trackerReducer(state, { type: 'buildingKind', id: before.id, kind: 'village' });
  assert.deepEqual(state.buildings[0], before);
  assert.equal(calculateProduction(state, 6).alice.wood, 2);
});

test('a shared robber hex blocks all adjacent players, while another matching hex still produces', () => {
  let state = preparedGame();
  state = trackerReducer(state, { type: 'robber', hexId: wood.id, recordSeven: false });
  assert.equal(state.rolls.length, 0);
  const production = calculateProduction(state, 6);
  assert.equal(production.alice.wood, 1);
  assert.equal(production.bob.wood, 0);
  state = trackerReducer(state, { type: 'robber', hexId: null, recordSeven: false });
  assert.equal(calculateProduction(state, 6).bob.wood, 2);
});

test('rolls save denied village and city production alongside resources actually received', () => {
  let state = preparedGame();
  state = trackerReducer(state, { type: 'robber', hexId: wood.id, recordSeven: false });
  state = trackerReducer(state, { type: 'roll', total: 6 });
  const roll = state.rolls.at(-1);
  assert.equal(roll.production.alice.wood, 1);
  assert.equal(roll.blockedProduction.alice.wood, 1);
  assert.equal(roll.production.bob.wood, 0);
  assert.equal(roll.blockedProduction.bob.wood, 2);
  assert.deepEqual(roll.blockedProduction.charlie, emptyResources());
  state = trackerReducer(state, { type: 'robber', hexId: null, recordSeven: false });
  state = trackerReducer(state, { type: 'buildingKind', id: state.buildings[0].id, kind: 'city' });
  state = trackerReducer(state, { type: 'roll', total: 6 });
  assert.deepEqual(state.rolls.at(-1).blockedProduction.alice, emptyResources());
  const restored = trackerReducer(JSON.parse(JSON.stringify(state)), { type: 'undoRoll' });
  assert.deepEqual(restored.rolls.at(-1), roll);
});

test('nonmatching rolls and sevens never report blocked resources', () => {
  let state = preparedGame();
  state = trackerReducer(state, { type: 'robber', hexId: wood.id, recordSeven: false });
  state = trackerReducer(state, { type: 'roll', total: 9 });
  assert.equal(state.rolls.at(-1).production.alice.wheat, 1);
  assert.deepEqual(state.rolls.at(-1).blockedProduction, Object.fromEntries(game.players.map((player) => [player.id, emptyResources()])));
  state = trackerReducer(state, { type: 'robber', hexId: wheat.id, recordSeven: true });
  for (const player of game.players) {
    assert.deepEqual(state.rolls.at(-1).production[player.id], emptyResources());
    assert.deepEqual(state.rolls.at(-1).blockedProduction[player.id], emptyResources());
  }
});

test('villages allow zero to three tiles and reject missing hexes or more than three', () => {
  const initial = playingTracker(game);
  assert.equal(addBuilding(initial, 'alice', []).buildings.length, 1);
  assert.equal(addBuilding(initial, 'alice', [wood.id], [wood]).buildings.length, 1);
  assert.equal(addBuilding(initial, 'alice', ['missing']), initial);
  assert.equal(addBuilding(initial, 'alice', ['a', 'b', 'c', 'd']), initial);
  const state = addBuilding(initial, 'alice', [wood.id, wood.id], [wood]);
  assert.deepEqual(state.buildings[0].hexIds, [wood.id]);
  assert.equal(calculateProduction(state, 6).alice.wood, 1);
  assert.equal(addBuilding(initial, 'alice', [wood.id], [{ ...wood, number: 7 }]), initial);
  assert.equal(addBuilding(initial, 'alice', [wood.id], [{ ...wood, resource: 'gold' }]), initial);
});

test('editing a city changes its tiles while preserving its label, owner, and kind', () => {
  const before = preparedGame();
  const city = before.buildings[1];
  const after = trackerReducer(before, { type: 'saveBuilding', id: city.id, playerId: city.playerId, hexIds: [wheat.id], newHexes: [] });
  assert.deepEqual(after.buildings[1], { ...city, hexIds: [wheat.id] });
  assert.equal(calculateProduction(after, 6).bob.wood, 0);
  assert.equal(calculateProduction(after, 9).bob.wheat, 2);
  assert.equal(trackerReducer(before, { type: 'saveBuilding', id: city.id, playerId: 'alice', hexIds: [], newHexes: [] }), before);
});

test('new villages use automatic labels and do not inherit the previous village’s tiles', () => {
  let state = addBuilding(playingTracker(game), 'alice', [wood.id], [wood]);
  state = addBuilding(state, 'alice', []);
  assert.equal(state.buildings[0].label, 'Settlement A');
  assert.equal(state.buildings[1].label, 'Settlement B');
  assert.deepEqual(state.buildings[1].hexIds, []);
  assert.equal(state.hexes[0].label, 'Hex 1');
  assert.deepEqual(state.buildings[0].hexIds, [wood.id]);
});

test('each player has independent village numbering that survives upgrades and removals', () => {
  let state = addBuilding(playingTracker(game), 'alice', []);
  state = addBuilding(state, 'bob', []);
  state = addBuilding(state, 'alice', []);
  state = addBuilding(state, 'bob', []);
  assert.deepEqual(state.buildings.map((building) => building.label), ['Settlement A', 'Settlement A', 'Settlement B', 'Settlement B']);
  assert.equal(new Set(state.buildings.map((building) => building.id)).size, 4);
  const aliceFirst = state.buildings[0].id;
  state = trackerReducer(state, { type: 'buildingKind', id: aliceFirst, kind: 'city' });
  assert.equal(state.buildings[0].label, 'Settlement A');
  state = trackerReducer(state, { type: 'removeBuilding', id: aliceFirst });
  state = addBuilding(state, 'alice', []);
  assert.equal(state.buildings.at(-1).label, 'Settlement C');
  assert.equal(state.buildings.find((building) => building.playerId === 'bob').label, 'Settlement A');
});

test('an already running game receives player-scoped labels without losing tracker data', () => {
  const original = preparedGame();
  const legacy = { ...original, buildings: original.buildings.map((building, index) => ({ ...building, label: 'Village ' + (index + 1) })) };
  delete legacy.nextVillageIndex;
  const migrated = ensureVillageIndexes(legacy);
  assert.deepEqual(migrated.buildings.map((building) => building.label), ['Settlement A', 'Settlement A']);
  assert.deepEqual(migrated.buildings.map(({ label: _label, ...building }) => building), original.buildings.map(({ label: _label, ...building }) => building));
  assert.equal(migrated.hexes, original.hexes);
  assert.equal(migrated.roads, original.roads);
  assert.equal(addBuilding(migrated, 'bob', []).buildings.at(-1).label, 'Settlement B');
  assert.equal(ensureVillageIndexes(migrated), migrated);
});

test('saved numbered settlements migrate to letters without filling gaps or changing their type', () => {
  let state = addBuilding(playingTracker(game), 'alice', [wood.id], [wood]);
  state = { ...state, buildings: [{ ...state.buildings[0], label: 'City 4', kind: 'city' }], nextVillageIndex: { ...state.nextVillageIndex, alice: 5 } };
  const migrated = ensureVillageIndexes(state);
  assert.deepEqual(migrated.buildings[0], { ...state.buildings[0], label: 'Settlement D' });
  assert.equal(addBuilding(migrated, 'alice', []).buildings.at(-1).label, 'Settlement E');
  assert.equal(ensureVillageIndexes(migrated), migrated);
});

test('an existing game without phase metadata stays in normal play at its current turn', () => {
  const state = { ...preparedGame(), turnIndex: 1, turnNumber: 7 };
  delete state.phase; delete state.placementStep;
  const migrated = ensureVillageIndexes(state);
  assert.equal(migrated.phase, 'playing');
  assert.equal(migrated.turnIndex, 1);
  assert.equal(migrated.turnNumber, 7);
  assert.equal(migrated.buildings, state.buildings);
});

test('editing an adjacent shared hex updates future production for every owner and preserves old rolls', () => {
  const before = trackerReducer(preparedGame(), { type: 'roll', total: 6 });
  const result = structuredClone(before.rolls[0]);
  const after = trackerReducer(before, {
    type: 'saveBuilding', id: before.buildings[0].id, playerId: 'alice',
    hexIds: before.buildings[0].hexIds, newHexes: [],
    updatedHexes: [{ ...wood, number: 8, resource: 'brick' }],
  });
  assert.equal(calculateProduction(after, 8).alice.brick, 1);
  assert.equal(calculateProduction(after, 8).bob.brick, 2);
  assert.equal(calculateProduction(after, 6).alice.wood, 1);
  assert.equal(calculateProduction(after, 6).bob.wood, 0);
  assert.equal(after.hexes[0].id, wood.id);
  assert.equal(after.hexes[0].label, before.hexes[0].label);
  assert.deepEqual(after.rolls[0], result);
  assert.equal(before.hexes[0].number, 6);
  const removed = trackerReducer(after, {
    type: 'saveBuilding', id: after.buildings[0].id, playerId: 'alice',
    hexIds: after.buildings[0].hexIds.filter((id) => id !== wood.id), newHexes: [],
  });
  assert.equal(calculateProduction(removed, 8).alice.brick, 0);
  assert.equal(calculateProduction(removed, 8).bob.brick, 2);
});

test('invalid shared hex edits leave the saved village and hex registry unchanged', () => {
  const state = preparedGame();
  const action = { type: 'saveBuilding', id: state.buildings[0].id, playerId: 'alice',
    hexIds: state.buildings[0].hexIds, newHexes: [] };
  for (const hex of [{ ...wood, number: 7 }, { ...wood, resource: 'gold' }, { ...wood, id: 'missing' }]) {
    assert.equal(trackerReducer(state, { ...action, updatedHexes: [hex] }), state);
  }
});

test('road counts belong to individual players and never go below zero', () => {
  let state = playingTracker(game);
  state = trackerReducer(state, { type: 'roads', playerId: 'alice', amount: 1 });
  state = trackerReducer(state, { type: 'roads', playerId: 'alice', amount: 1 });
  assert.equal(state.roads.alice, 2);
  assert.equal(state.roads.bob, 0);
  state = trackerReducer(state, { type: 'roads', playerId: 'alice', amount: -1 });
  assert.equal(state.roads.alice, 1);
  state = trackerReducer(state, { type: 'roads', playerId: 'bob', amount: -1 });
  assert.equal(state.roads.bob, 0);
});

test('consecutive identical rolls are distinct and undo restores the previous result', () => {
  let state = preparedGame();
  state = trackerReducer(state, { type: 'roll', total: 6 });
  const first = structuredClone(state.rolls[0]);
  state = trackerReducer(state, { type: 'roll', total: 6 });
  assert.equal(state.rolls.length, 2);
  assert.notEqual(state.rolls[0].id, state.rolls[1].id);
  assert.deepEqual(state.rolls[1].production, first.production);
  assert.equal(state.turnIndex, 0);
  state = trackerReducer(state, { type: 'undoRoll' });
  assert.deepEqual(state.rolls, [first]);
  assert.equal(state.buildings.length, 2);
  state = trackerReducer(state, { type: 'undoRoll' });
  assert.equal(state.rolls.length, 0);
  assert.equal(trackerReducer(state, { type: 'undoRoll' }), state);
  for (const total of [1, 13, 6.5, NaN]) assert.equal(trackerReducer(state, { type: 'roll', total }), state);
});

test('later edits and robber moves cannot rewrite resource results from an earlier roll', () => {
  let state = trackerReducer(preparedGame(), { type: 'roll', total: 6 });
  const result = structuredClone(state.rolls[0].production);
  state = trackerReducer(state, { type: 'buildingKind', id: state.buildings[0].id, kind: 'city' });
  state = trackerReducer(state, { type: 'removeBuilding', id: state.buildings[1].id });
  state = trackerReducer(state, { type: 'robber', hexId: moreWood.id, recordSeven: false });
  assert.deepEqual(state.rolls[0].production, result);
  assert.equal(calculateProduction(state, 6).alice.wood, 2);
  assert.equal(calculateProduction(state, 6).bob.wood, 0);
});

test('a 7 produces nothing, moves the robber, and undo restores its previous placement', () => {
  let state = preparedGame();
  state = trackerReducer(state, { type: 'robber', hexId: wheat.id, recordSeven: false });
  state = trackerReducer(state, { type: 'robber', hexId: wood.id, recordSeven: true });
  assert.equal(state.rolls[0].total, 7);
  assert.equal(state.robberHexId, wood.id);
  for (const counts of Object.values(state.rolls[0].production)) assert.deepEqual(counts, emptyResources());
  state = trackerReducer(state, { type: 'undoRoll' });
  assert.equal(state.robberHexId, wheat.id);
  assert.equal(state.rolls.length, 0);
});

test('moving the robber from a recorded 7 keeps one roll and undo restores its previous position', () => {
  let state = trackerReducer(preparedGame(), { type: 'robber', hexId: wheat.id, recordSeven: false });
  state = trackerReducer(state, { type: 'roll', total: 7 });
  const roll = currentTurnRoll(state);
  const nextRollId = state.nextRollId;
  state = trackerReducer(state, { type: 'robber', hexId: wood.id, recordSeven: false, sourceRollId: roll.id });
  assert.equal(state.robberHexId, wood.id);
  assert.equal(state.robberSourceRollId, roll.id);
  assert.equal(state.rolls.length, 1);
  assert.equal(state.nextRollId, nextRollId);
  assert.equal(currentTurnRoll(state), roll);
  state = trackerReducer(JSON.parse(JSON.stringify(state)), { type: 'undoRoll' });
  assert.equal(state.robberHexId, wheat.id);
  assert.equal(state.rolls.length, 0);
});

test('robber moves cannot attach to another turn or to a roll other than 7', () => {
  const nonSeven = trackerReducer(preparedGame(), { type: 'roll', total: 6 });
  const action = { type: 'robber', hexId: wood.id, recordSeven: false, sourceRollId: nonSeven.rolls.at(-1).id };
  assert.equal(trackerReducer(nonSeven, action), nonSeven);
  const seven = trackerReducer(preparedGame(), { type: 'roll', total: 7 });
  assert.equal(trackerReducer(seven, { ...action, recordSeven: true }), seven);
  const next = trackerReducer(seven, { type: 'nextTurn' });
  assert.equal(trackerReducer(next, action), next);
});

test('the robber can add and select an unentered hex, which stays available and can be reused by a village', () => {
  const hex = { id: 'hex-1', label: 'Hex 1', number: 8, resource: 'sheep' };
  for (const recordSeven of [false, true]) {
    let state = trackerReducer(playingTracker(game), { type: 'robber', hexId: hex.id, recordSeven, newHexes: [hex] });
    assert.equal(state.robberHexId, hex.id);
    assert.equal(state.hexes.length, 1);
    assert.equal(state.nextHexId, 2);
    assert.equal(state.rolls.length, recordSeven ? 1 : 0);
    state = trackerReducer(state, { type: 'robber', hexId: null, recordSeven: false });
    assert.deepEqual(robberHexChoices(state).map((item) => item.id), [hex.id]);
    state = addBuilding(state, 'alice', [hex.id]);
    assert.equal(state.hexes.length, 1);
    assert.equal(calculateProduction(state, 8).alice.sheep, 1);
    state = trackerReducer(state, { type: 'robber', hexId: hex.id, recordSeven: false });
    assert.equal(calculateProduction(state, 8).alice.sheep, 0);
  }
});

test('invalid robber hex additions leave the registry, robber, and roll history unchanged', () => {
  const state = preparedGame();
  const hex = { id: 'hex-4', label: 'Hex 4', number: 8, resource: 'sheep' };
  const action = { type: 'robber', hexId: hex.id, recordSeven: true };
  for (const invalid of [{ ...hex, number: 7 }, { ...hex, resource: 'gold' }, { ...hex, id: wood.id }]) {
    assert.equal(trackerReducer(state, { ...action, newHexes: [invalid] }), state);
  }
  assert.equal(trackerReducer(state, { ...action, hexId: 'missing', newHexes: [hex] }), state);
});

test('undoing a 7 preserves a subsequent independent knight move', () => {
  let state = trackerReducer(preparedGame(), { type: 'robber', hexId: wood.id, recordSeven: true });
  state = trackerReducer(state, { type: 'robber', hexId: wheat.id, recordSeven: false });
  state = trackerReducer(state, { type: 'undoRoll' });
  assert.equal(state.robberHexId, wheat.id);
});

test('turns require a roll and advance explicitly through the established player order', () => {
  let state = playingTracker(game);
  for (let turn = 1; turn <= 4; turn++) {
    assert.equal(state.turnNumber, turn);
    assert.equal(state.players[state.turnIndex].id, ['alice', 'bob', 'charlie', 'alice'][turn - 1]);
    assert.equal(trackerReducer(state, { type: 'nextTurn' }), state);
    state = trackerReducer(state, { type: 'roll', total: 6 });
    state = trackerReducer(state, { type: 'nextTurn' });
  }
});
