export const PLAYER_COLOURS = [
  { id: 'red', name: 'Red', hex: '#bd4239' },
  { id: 'blue', name: 'Blue', hex: '#326cad' },
  { id: 'white', name: 'White', hex: '#fffdf5' },
  { id: 'orange', name: 'Orange', hex: '#db7b27' },
  { id: 'green', name: 'Green', hex: '#447955' },
  { id: 'brown', name: 'Brown', hex: '#795240' },
  { id: 'teal', name: 'Teal', hex: '#16877f' },
  { id: 'purple', name: 'Purple', hex: '#8755b3' },
] as const;

export type PlayerColour = (typeof PLAYER_COLOURS)[number]['id'];
export type Player = { id: string; name: string; colour: PlayerColour };
export type StartedGame = { players: Player[]; randomized: boolean };

export function rollDice(random: () => number = Math.random): number {
  return Math.floor(random() * 6) + 1 + Math.floor(random() * 6) + 1;
}

export function applyPlayerDrop(players: Player[], from: number, to: number, moved: boolean): Player[] {
  if (!moved || from === to || !Number.isInteger(from) || !Number.isInteger(to)
    || from < 0 || to < 0 || from >= players.length || to >= players.length) return players;
  const reordered = [...players];
  const [player] = reordered.splice(from, 1);
  reordered.splice(to, 0, player);
  return reordered;
}

export function choosePlayerColour(players: readonly Player[], id: string, colour: PlayerColour): Player[] {
  const selectedPlayer = players.find((player) => player.id === id);
  if (!selectedPlayer) return [...players];
  return players.map((player) => {
    if (player.id === id) return { ...player, colour };
    if (player.colour === colour) return { ...player, colour: selectedPlayer.colour };
    return player;
  });
}

export function lobbyError(players: readonly Player[]): string | null {
  if (players.length < 3 || players.length > 6) return 'Add 3–6 players to start.';
  if (players.some((player) => !player.name.trim())) return 'Give every player a name.';
  if (players.some((player) => !PLAYER_COLOURS.some((colour) => colour.id === player.colour))) {
    return 'Choose a colour for every player.';
  }
  if (new Set(players.map((player) => player.colour)).size !== players.length) {
    return 'Choose a different colour for each player.';
  }
  return null;
}

export function startGame(
  players: readonly Player[],
  randomized: boolean,
  random: () => number = Math.random,
): StartedGame {
  const error = lobbyError(players);
  if (error) throw new Error(error);
  const orderedPlayers = players.map((player) => ({ ...player, name: player.name.trim() }));
  if (randomized) {
    for (let index = orderedPlayers.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(random() * (index + 1));
      [orderedPlayers[index], orderedPlayers[swapIndex]] = [orderedPlayers[swapIndex], orderedPlayers[index]];
    }
  }
  return { players: orderedPlayers, randomized };
}
