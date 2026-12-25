import type { Player, StartedGame } from './game';
import { DEFAULT_TURN_SECONDS, startTurnTimer, validTurnDuration, type TurnTimerState } from './timer.ts';

export const ROLL_NUMBERS = [2, 3, 4, 5, 6, 8, 9, 10, 11, 12] as const;
export const DICE_NUMBERS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;
export const RESOURCES = [
  { id: 'wood', name: 'Wood', colour: '#447955' },
  { id: 'brick', name: 'Brick', colour: '#b46443' },
  { id: 'sheep', name: 'Sheep', colour: '#79974e' },
  { id: 'wheat', name: 'Wheat', colour: '#b38a2e' },
  { id: 'ore', name: 'Ore', colour: '#6f7d89' },
] as const;
export type Resource = (typeof RESOURCES)[number]['id'];
export const HEX_RESOURCES = [...RESOURCES, { id: 'desert', name: 'Desert', colour: '#c4a66a' }] as const;
export type HexResource = (typeof HEX_RESOURCES)[number]['id'];
export type ResourceCounts = Record<Resource, number>;
export type HexTile = { id: string; label: string; number: number | null; resource: HexResource };

export function desertLimit(playerCount: number): number { return playerCount >= 5 ? 2 : 1; }

function validHex(hex: HexTile): boolean {
  return hex.resource === 'desert' ? hex.number === null
    : ROLL_NUMBERS.some((number) => number === hex.number) && RESOURCES.some((resource) => resource.id === hex.resource);
}

function compareHexes(first: HexTile, second: HexTile): number { return (first.number ?? 13) - (second.number ?? 13); }

export function nextAvailableHexNumber(hexes: readonly Pick<HexTile, 'id'>[], start = 1): number {
  const ids = new Set(hexes.map((hex) => hex.id));
  let next = start;
  while (ids.has('hex-' + next)) next += 1;
  return next;
}
export type Building = { id: string; playerId: string; label: string; kind: 'village' | 'city'; hexIds: string[] };

export function settlementLabel(index: number): string {
  let letters = '';
  for (let value = index; value > 0; value = Math.floor((value - 1) / 26)) {
    letters = String.fromCharCode(65 + (value - 1) % 26) + letters;
  }
  return 'Settlement ' + letters;
}

export function adjacentHexLabel(hexIds: readonly string[], id: string): string | null {
  const index = hexIds.indexOf(id);
  return index < 0 ? null : 'Hex ' + (index + 1);
}

export function adjacentHexes(hexes: readonly HexTile[], hexIds: readonly string[]): HexTile[] {
  const byId = new Map(hexes.map((hex) => [hex.id, hex]));
  return hexIds.map((id) => byId.get(id)).filter((hex): hex is HexTile => !!hex);
}
export type Roll = {
  id: number; total: number; playerId: string; production: Record<string, ResourceCounts>;
  turnNumber?: number;
  blockedProduction?: Record<string, ResourceCounts>;
  robberBefore: { hexId: string | null; sourceRollId: number | null };
};
export type TrackerState = {
  automaticRolls?: boolean;
  robberStartInitialized?: boolean;
  turnTimer?: TurnTimerState;
  phase: 'placement' | 'playing'; placementStep: number;
  players: Player[]; roads: Record<string, number>; buildings: Building[]; hexes: HexTile[];
  longestRoadPlayerId: string | null;
  knights: Record<string, number>; largestArmyPlayerId: string | null;
  nextVillageIndex: Record<string, number>;
  robberHexIds: string[];
  rolls: Roll[]; turnIndex: number; turnNumber: number; robberHexId: string | null;
  robberSourceRollId: number | null; nextBuildingId: number; nextHexId: number; nextRollId: number;
};

export function robberHexChoices(state: Pick<TrackerState, 'hexes' | 'buildings' | 'robberHexId' | 'robberHexIds'>): HexTile[] {
  const usedIds = new Set(state.buildings.flatMap((building) => building.hexIds));
  return state.hexes.filter((hex) => hex.resource === 'desert' || usedIds.has(hex.id) || hex.id === state.robberHexId || (state.robberHexIds ?? []).includes(hex.id))
    .sort(compareHexes);
}

export function existingHexSuggestions(
  state: Pick<TrackerState, 'hexes' | 'buildings' | 'players'>, selectedIds: readonly string[],
  number: number | null, resource: HexResource | null, buildingId?: string,
): { hex: HexTile; neighbours: { player: Player; buildings: Building[] }[] }[] {
  return state.hexes.filter((hex) => !selectedIds.includes(hex.id)
    && (number === null || hex.number === number) && (resource === null || hex.resource === resource)
    && state.buildings.filter((building) => building.id !== buildingId && building.hexIds.includes(hex.id)).length < 3)
    .sort(compareHexes)
    .map((hex) => ({ hex, neighbours: hexNeighbours(state, hex.id) }));
}

export function hexNeighbours(state: Pick<TrackerState, 'players' | 'buildings'>, hexId: string): { player: Player; buildings: Building[] }[] {
  return state.players.map((player) => ({
    player, buildings: state.buildings.filter((building) => building.playerId === player.id && building.hexIds.includes(hexId)),
  })).filter((neighbour) => neighbour.buildings.length > 0);
}

export function emptyResources(): ResourceCounts {
  return { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 };
}

export function createTracker(game: StartedGame, turnDurationSeconds = DEFAULT_TURN_SECONDS, automaticRolls = false): TrackerState {
  const hexes: HexTile[] = Array.from({ length: desertLimit(game.players.length) }, (_, index) => ({
    id: 'hex-' + (index + 1), label: 'Hex ' + (index + 1), number: null, resource: 'desert',
  }));
  return {
    automaticRolls,
    turnTimer: { durationSeconds: validTurnDuration(turnDurationSeconds) ? turnDurationSeconds : DEFAULT_TURN_SECONDS, deadline: null, acknowledged: false },
    phase: 'placement', placementStep: 0,
    players: game.players.map((player) => ({ ...player })),
    roads: Object.fromEntries(game.players.map((player) => [player.id, 0])),
    knights: Object.fromEntries(game.players.map((player) => [player.id, 0])), largestArmyPlayerId: null,
    nextVillageIndex: Object.fromEntries(game.players.map((player) => [player.id, 1])),
    buildings: [], hexes, rolls: [], turnIndex: 0, turnNumber: 1, longestRoadPlayerId: null, robberHexIds: [],
    robberHexId: 'hex-1', robberStartInitialized: true, robberSourceRollId: null, nextBuildingId: 1, nextHexId: hexes.length + 1, nextRollId: 1,
  };
}

export function ensureRobberStart(state: TrackerState): TrackerState {
  let hexes = state.hexes;
  let nextHexId = state.nextHexId;
  for (let count = hexes.filter((hex) => hex.resource === 'desert').length; count < desertLimit(state.players.length); count += 1) {
    const index = nextAvailableHexNumber(hexes, nextHexId);
    hexes = [...hexes, { id: 'hex-' + index, label: 'Hex ' + index, number: null, resource: 'desert' }];
    nextHexId = index + 1;
  }
  if (hexes !== state.hexes) state = { ...state, hexes, nextHexId };
  if (state.robberStartInitialized) return state;
  if (state.robberHexId !== null) return { ...state, robberStartInitialized: true };
  return { ...state, robberHexId: state.hexes.find((hex) => hex.resource === 'desert')!.id, robberStartInitialized: true };
}

export function ensureVillageIndexes(state: TrackerState): TrackerState {
  if (!state.phase) state = { ...state, phase: 'playing', placementStep: state.players.length * 2 };
  if (!state.knights) state = { ...state, knights: Object.fromEntries(state.players.map((player) => [player.id, 0])), largestArmyPlayerId: null };
  if (state.nextVillageIndex) {
    const buildings = state.buildings.map((building) => {
      const index = /^(Village|City) ([1-9][0-9]*)$/.exec(building.label)?.[2];
      const label = index ? settlementLabel(Number(index)) : building.label;
      return label === building.label ? building : { ...building, label };
    });
    return buildings.some((building, index) => building !== state.buildings[index]) ? { ...state, buildings } : state;
  }
  const nextVillageIndex = Object.fromEntries(state.players.map((player) => [player.id, 1]));
  const buildings = state.buildings.map((building) => {
    const index = nextVillageIndex[building.playerId]++;
    return { ...building, label: settlementLabel(index) };
  });
  return { ...state, buildings, nextVillageIndex };
}

export function placementOrder(players: readonly Player[]): string[] {
  return [...players, ...[...players].reverse()].map((player) => player.id);
}

export function placementProgress(state: TrackerState): { requiredCount: number; villagePlaced: boolean; roadPlaced: boolean; ready: boolean } {
  const requiredCount = state.placementStep < state.players.length ? 1 : 2;
  const playerId = state.players[state.turnIndex].id;
  const villagePlaced = state.buildings.filter((building) => building.playerId === playerId && building.kind === 'village').length === requiredCount;
  const roadPlaced = state.roads[playerId] === requiredCount;
  return { requiredCount, villagePlaced, roadPlaced, ready: villagePlaced && roadPlaced };
}

export type PlayerPoints = { villagePoints: number; cityPoints: number; longestRoadPoints: number; largestArmyPoints: number; total: number };

export function calculatePoints(state: Pick<TrackerState, 'players' | 'buildings' | 'roads' | 'longestRoadPlayerId' | 'knights' | 'largestArmyPlayerId'>): Record<string, PlayerPoints> {
  return Object.fromEntries(state.players.map((player) => {
    const buildings = state.buildings.filter((building) => building.playerId === player.id);
    const villagePoints = buildings.filter((building) => building.kind === 'village').length;
    const cityPoints = buildings.filter((building) => building.kind === 'city').length * 2;
    const longestRoadPoints = state.longestRoadPlayerId === player.id && state.roads[player.id] >= 5 ? 2 : 0;
    const largestArmyPoints = state.largestArmyPlayerId === player.id && (state.knights?.[player.id] ?? 0) >= 3 ? 2 : 0;
    return [player.id, { villagePoints, cityPoints, longestRoadPoints, largestArmyPoints, total: villagePoints + cityPoints + longestRoadPoints + largestArmyPoints }];
  }));
}

export function calculateProduction(state: Pick<TrackerState, 'players' | 'buildings' | 'hexes' | 'robberHexId'>, total: number): Record<string, ResourceCounts> {
  const production = Object.fromEntries(state.players.map((player) => [player.id, emptyResources()]));
  if (total === 7) return production;
  const hexes = new Map(state.hexes.map((hex) => [hex.id, hex]));
  for (const building of state.buildings) {
    for (const id of new Set(building.hexIds)) {
      const hex = hexes.get(id);
      if (hex && hex.resource !== 'desert' && hex.number === total && id !== state.robberHexId && production[building.playerId]) {
        production[building.playerId][hex.resource] += building.kind === 'city' ? 2 : 1;
      }
    }
  }
  return production;
}

export type TrackerAction =
  | { type: 'playKnight'; playerId: string; hexId: string | null; newHexes?: HexTile[] }
  | { type: 'knights'; playerId: string; amount: number }
  | { type: 'roads'; playerId: string; amount: number }
  | { type: 'longestRoad'; playerId: string | null }
  | { type: 'saveBuilding'; id: string | null; playerId: string; hexIds: string[]; newHexes: HexTile[]; updatedHexes?: HexTile[] }
  | { type: 'buildingKind'; id: string; kind: Building['kind'] }
  | { type: 'removeBuilding'; id: string }
  | { type: 'roll'; total: number }
  | { type: 'undoRoll' }
  | { type: 'nextTurn' }
  | { type: 'acknowledgeTurnTimer' }
  | { type: 'toggleTurnTimer' }
  | { type: 'robber'; hexId: string | null; recordSeven: boolean; newHexes?: HexTile[]; sourceRollId?: number };

export function currentTurnRoll(state: Pick<TrackerState, 'phase' | 'turnNumber' | 'turnIndex' | 'players' | 'rolls'>): Roll | undefined {
  const last = state.rolls.at(-1);
  return state.phase === 'playing' && last?.turnNumber === state.turnNumber && last.playerId === state.players[state.turnIndex].id ? last : undefined;
}

function recordRoll(state: TrackerState, total: number, robberBefore = { hexId: state.robberHexId, sourceRollId: state.robberSourceRollId }): TrackerState {
  if (state.phase === 'placement') return state;
  if (!Number.isInteger(total) || total < 2 || total > 12) return state;
  const production = calculateProduction(state, total);
  const potential = calculateProduction({ ...state, robberHexId: null }, total);
  const blockedProduction = Object.fromEntries(state.players.map((player) => [player.id,
    Object.fromEntries(RESOURCES.map(({ id }) => [id, potential[player.id][id] - production[player.id][id]])) as ResourceCounts,
  ]));
  return { ...state, nextRollId: state.nextRollId + 1, rolls: [...state.rolls, {
    id: state.nextRollId, total, playerId: state.players[state.turnIndex].id, turnNumber: state.turnNumber,
    production, blockedProduction, robberBefore,
  }] };
}

export function trackerReducer(state: TrackerState, action: TrackerAction): TrackerState {
  state = ensureVillageIndexes(state);
  switch (action.type) {
    case 'playKnight': {
      if (state.phase === 'placement' || !state.players.some((player) => player.id === action.playerId)) return state;
      const moved = trackerReducer(state, { type: 'robber', hexId: action.hexId, recordSeven: false, newHexes: action.newHexes });
      return moved === state ? state : trackerReducer(moved, { type: 'knights', playerId: action.playerId, amount: 1 });
    }
    case 'knights': {
      if (state.phase === 'placement' || !state.players.some((player) => player.id === action.playerId)
        || !Number.isInteger(action.amount) || Math.abs(action.amount) !== 1) return state;
      const knights = { ...state.knights, [action.playerId]: Math.max(0, state.knights[action.playerId] + action.amount) };
      const highest = Math.max(3, ...state.players.map((player) => knights[player.id]));
      const leaders = state.players.filter((player) => knights[player.id] === highest);
      const largestArmyPlayerId = leaders.some((player) => player.id === state.largestArmyPlayerId)
        ? state.largestArmyPlayerId : leaders.length === 1 ? leaders[0].id : null;
      return { ...state, knights, largestArmyPlayerId };
    }
    case 'roads': {
      if (!(action.playerId in state.roads) || !Number.isInteger(action.amount)) return state;
      if (state.phase === 'placement' && (action.playerId !== state.players[state.turnIndex].id
        || Math.abs(action.amount) !== 1 || state.roads[action.playerId] + action.amount > placementProgress(state).requiredCount)) return state;
      const roads = { ...state.roads, [action.playerId]: Math.max(0, state.roads[action.playerId] + action.amount) };
      const longestRoadPlayerId = state.longestRoadPlayerId && roads[state.longestRoadPlayerId] >= 5 ? state.longestRoadPlayerId : null;
      return { ...state, roads, longestRoadPlayerId };
    }
    case 'longestRoad': {
      if (state.phase === 'placement') return state;
      if (action.playerId !== null && (!state.players.some((player) => player.id === action.playerId) || !(state.roads[action.playerId] >= 5))) return state;
      return { ...state, longestRoadPlayerId: action.playerId };
    }
    case 'saveBuilding': {
      const existing = state.buildings.find((building) => building.id === action.id);
      if (state.phase === 'placement' && (action.playerId !== state.players[state.turnIndex].id
        || (!existing && state.buildings.filter((building) => building.playerId === action.playerId).length >= placementProgress(state).requiredCount))) return state;
      if (!state.players.some((player) => player.id === action.playerId) || (action.id && !existing)
        || (existing && existing.playerId !== action.playerId)) return state;
      const hexIds = [...new Set(action.hexIds)];
      if (hexIds.length > 3) return state;
      if (hexIds.some((id) => !existing?.hexIds.includes(id)
        && state.buildings.filter((building) => building.hexIds.includes(id)).length >= 3)) return state;
      const usedNewHexes = action.newHexes.filter((hex) => hexIds.includes(hex.id));
      const updatedHexes = action.updatedHexes ?? [];
      if (updatedHexes.some((hex) => !hexIds.includes(hex.id) || !state.hexes.some((saved) => saved.id === hex.id)
        || !validHex(hex) || (hex.resource === 'desert') !== (state.hexes.find((saved) => saved.id === hex.id)?.resource === 'desert'))
        || new Set(updatedHexes.map((hex) => hex.id)).size !== updatedHexes.length) return state;
      if (usedNewHexes.some((hex) => hex.resource === 'desert' || !validHex(hex)
        || !/^hex-[1-9][0-9]*$/.test(hex.id) || state.hexes.some((saved) => saved.id === hex.id))
        || new Set(usedNewHexes.map((hex) => hex.id)).size !== usedNewHexes.length) return state;
      const hexes = [...state.hexes.map((hex) => {
        const updated = updatedHexes.find((item) => item.id === hex.id);
        return updated ? { ...hex, number: updated.number, resource: updated.resource } : hex;
      }), ...usedNewHexes.map((hex) => ({ ...hex, label: 'Hex ' + Number(hex.id.slice(4)) }))];
      if (hexIds.some((id) => !hexes.some((hex) => hex.id === id))) return state;
      if (hexes.filter((hex) => hex.resource === 'desert').length > desertLimit(state.players.length)) return state;
      const building: Building = {
        id: existing?.id ?? 'building-' + state.nextBuildingId, playerId: action.playerId,
        label: existing?.label || settlementLabel(state.nextVillageIndex[action.playerId]),
        kind: existing?.kind ?? 'village', hexIds,
      };
      return { ...state, hexes,
        buildings: existing ? state.buildings.map((item) => item.id === existing.id ? building : item) : [...state.buildings, building],
        nextBuildingId: state.nextBuildingId + (existing ? 0 : 1),
        nextVillageIndex: existing ? state.nextVillageIndex : { ...state.nextVillageIndex, [action.playerId]: state.nextVillageIndex[action.playerId] + 1 },
        nextHexId: Math.max(state.nextHexId, ...usedNewHexes.map((hex) => Number(hex.id.slice(4)) + 1)),
      };
    }
    case 'buildingKind':
      if (state.phase === 'placement') return state;
      return { ...state, buildings: state.buildings.map((building) => building.id === action.id ? { ...building, kind: action.kind } : building) };
    case 'removeBuilding':
      if (state.phase === 'placement' && state.buildings.find((building) => building.id === action.id)?.playerId !== state.players[state.turnIndex].id) return state;
      return { ...state, buildings: state.buildings.filter((building) => building.id !== action.id) };
    case 'roll':
      return recordRoll(state, action.total);
    case 'undoRoll': {
      const last = state.rolls.at(-1);
      if (!last) return state;
      const undoRobber = last.total === 7 && state.robberSourceRollId === last.id;
      return { ...state, rolls: state.rolls.slice(0, -1),
        robberHexId: undoRobber ? last.robberBefore.hexId : state.robberHexId,
        robberSourceRollId: undoRobber ? last.robberBefore.sourceRollId : state.robberSourceRollId,
      };
    }
    case 'nextTurn': {
      if (state.phase === 'placement') {
        if (!placementProgress(state).ready) return state;
        const nextStep = state.placementStep + 1;
        if (nextStep === state.players.length * 2) return { ...state, phase: 'playing', placementStep: nextStep, turnIndex: 0, turnNumber: 1, turnTimer: startTurnTimer(state.turnTimer),
          // Each player has at least one connected road; the two setup pieces may be separate.
          roads: Object.fromEntries(state.players.map((player) => [player.id, 1])),
        };
        const nextPlayerId = placementOrder(state.players)[nextStep];
        return { ...state, placementStep: nextStep, turnIndex: state.players.findIndex((player) => player.id === nextPlayerId) };
      }
      if (!currentTurnRoll(state)) return state;
      return { ...state, turnIndex: (state.turnIndex + 1) % state.players.length, turnNumber: state.turnNumber + 1, turnTimer: startTurnTimer(state.turnTimer) };
    }
    case 'acknowledgeTurnTimer':
      if (!state.turnTimer || state.turnTimer.deadline === null || state.turnTimer.pausedRemainingMs !== undefined || state.turnTimer.deadline > Date.now() || state.turnTimer.acknowledged) return state;
      return { ...state, turnTimer: { ...state.turnTimer, acknowledged: true } };
    case 'toggleTurnTimer': {
      const timer = state.turnTimer;
      if (state.phase !== 'playing' || !timer || timer.deadline === null) return state;
      const now = Date.now();
      if (timer.pausedRemainingMs !== undefined) return { ...state, turnTimer: { ...timer, deadline: now + timer.pausedRemainingMs, pausedRemainingMs: undefined } };
      if (timer.deadline <= now) return state;
      return { ...state, turnTimer: { ...timer, pausedRemainingMs: timer.deadline - now } };
    }
    case 'robber': {
      if (state.phase === 'placement') return state;
      if (action.hexId === state.robberHexId) return state;
      if (action.sourceRollId !== undefined && (action.recordSeven || currentTurnRoll(state)?.id !== action.sourceRollId || currentTurnRoll(state)?.total !== 7)) return state;
      const newHexes = action.newHexes ?? [];
      if (newHexes.some((hex) => hex.resource === 'desert' || !validHex(hex) || !/^hex-[1-9][0-9]*$/.test(hex.id)
        || state.hexes.some((saved) => saved.id === hex.id)) || new Set(newHexes.map((hex) => hex.id)).size !== newHexes.length) return state;
      const hexes = [...state.hexes, ...newHexes.map((hex) => ({ ...hex, label: 'Hex ' + Number(hex.id.slice(4)) }))];
      if (hexes.filter((hex) => hex.resource === 'desert').length > desertLimit(state.players.length)) return state;
      if (action.hexId !== null && !hexes.some((hex) => hex.id === action.hexId)) return state;
      const changed = { ...state, hexes, robberHexId: action.hexId, robberSourceRollId: action.recordSeven ? state.nextRollId : action.sourceRollId ?? null,
        robberHexIds: [...(state.robberHexIds ?? []), ...newHexes.map((hex) => hex.id)],
        nextHexId: Math.max(state.nextHexId, ...newHexes.map((hex) => Number(hex.id.slice(4)) + 1)),
      };
      return action.recordSeven ? recordRoll(changed, 7, { hexId: state.robberHexId, sourceRollId: state.robberSourceRollId }) : changed;
    }
  }
}
