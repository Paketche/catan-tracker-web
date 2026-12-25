import { useEffect, useState, useSyncExternalStore } from 'react';
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { applyPlayerDrop, choosePlayerColour, lobbyError, PLAYER_COLOURS, startGame, type Player } from './game';
import { createTracker, ensureRobberStart, ensureVillageIndexes, trackerReducer, type TrackerState } from './tracker';
import { TrackerScreen } from './TrackerScreen';
import { Avatar, Button, Dialog, Info } from './ui';
import { useTheme } from './theme';
import { ThemeControl } from './ThemeControl';
import { MAX_TURN_SECONDS, MIN_TURN_SECONDS, TURN_SECONDS_STEP, normalizeTurnDuration } from './timer';
import { enableTurnChime } from './sound';
import './App.css';

const STORAGE_KEY = 'catan-tracker-web-v1';
let storageFailed = false;
const storageListeners = new Set<() => void>();
function storageSnapshot() { return storageFailed; }
function subscribeStorage(listener: () => void) { storageListeners.add(listener); return () => { storageListeners.delete(listener); }; }
function reportStorageFailure(failed: boolean) {
  if (storageFailed === failed) return;
  storageFailed = failed; storageListeners.forEach((listener) => listener());
}
type Saved = { version: number; players: Player[]; randomized: boolean; tracker: TrackerState | null; turnDurationSeconds?: number };
function validPlayers(value: unknown): value is Player[] {
  return Array.isArray(value) && value.length >= 3 && value.length <= 6 && value.every((player) =>
    typeof player?.id === 'string' && typeof player.name === 'string' && PLAYER_COLOURS.some((colour) => colour.id === player.colour));
}
function readSaved(): Saved | null {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Saved | null;
    if (!saved || saved.version !== 1 || !validPlayers(saved.players)) return null;
    if (saved.tracker && (!validPlayers(saved.tracker.players) || !Array.isArray(saved.tracker.buildings)
      || !Array.isArray(saved.tracker.hexes) || !Array.isArray(saved.tracker.rolls) || !saved.tracker.roads
      || !Number.isInteger(saved.tracker.turnIndex) || saved.tracker.turnIndex < 0 || saved.tracker.turnIndex >= saved.tracker.players.length)) return null;
    return saved;
  } catch { return null; }
}
const saved = readSaved();
const savedDuration = normalizeTurnDuration(saved?.turnDurationSeconds);
const initialPlayers: Player[] = PLAYER_COLOURS.slice(0, 3).map((colour, index) => ({ id: 'player-' + (index + 1), name: '', colour: colour.id }));

function LobbyPlayer({ player, index, removable, reorderable, onName, onColour, onRemove }: {
  player: Player; index: number; removable: boolean; reorderable: boolean; onName: (name: string) => void; onColour: () => void; onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: player.id, disabled: !reorderable });
  return <div ref={setNodeRef} className={'lobby-player' + (isDragging ? ' dragging' : '')} style={{ transform: CSS.Transform.toString(transform), transition }}>
    {reorderable && <button className="drag-handle" aria-label={'Reorder ' + (player.name || 'Player ' + (index + 1))} {...attributes} {...listeners}>≡</button>}
    <span className="order-number">{index + 1}</span>
    <button className="colour-button" aria-label={'Change colour for ' + (player.name || 'Player ' + (index + 1))} onClick={onColour}><Avatar player={player} /></button>
    <input aria-label={'Player ' + (index + 1) + ' name'} placeholder={'Player ' + (index + 1) + ' name'} value={player.name} onChange={(event) => onName(event.target.value)} autoComplete="off" />
    <button className="icon-button remove" aria-label={'Remove ' + (player.name || 'Player ' + (index + 1))} disabled={!removable} onClick={onRemove}>×</button>
  </div>;
}

export default function App() {
  useEffect(enableTurnChime, []);
  const { dark, changeTheme } = useTheme();
  const themeControl = <ThemeControl dark={dark} onChange={(dark) => changeTheme(dark ? 'dark' : 'light')} />;
  const [players, setPlayers] = useState(saved?.players ?? initialPlayers);
  const [randomized, setRandomized] = useState(saved?.randomized ?? true);
  const [automaticRolls, setAutomaticRolls] = useState(false);
  const [turnDurationSeconds, setTurnDurationSeconds] = useState(savedDuration);
  const [tracker, setTracker] = useState<TrackerState | null>(saved?.tracker ? ensureRobberStart(ensureVillageIndexes(saved.tracker)) : null);
  const [colourPlayer, setColourPlayer] = useState<string | null>(null);
  const [keyboard, setKeyboard] = useState(false);
  const savingError = useSyncExternalStore(subscribeStorage, storageSnapshot);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const error = lobbyError(players);
  const chosen = players.find((player) => player.id === colourPlayer);
  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, players, randomized, tracker, turnDurationSeconds })); reportStorageFailure(false); }
    catch { reportStorageFailure(true); }
  }, [players, randomized, tracker, turnDurationSeconds]);
  useEffect(() => {
    const viewport = window.visualViewport;
    const update = () => setKeyboard(!!viewport && document.documentElement.clientHeight - viewport.height > 120);
    viewport?.addEventListener('resize', update); window.addEventListener('resize', update); update();
    return () => { viewport?.removeEventListener('resize', update); window.removeEventListener('resize', update); };
  }, []);
  function dragEnd(event: DragEndEvent) {
    if (randomized || !event.over) return;
    setPlayers((players) => applyPlayerDrop(players, players.findIndex((player) => player.id === event.active.id), players.findIndex((player) => player.id === event.over!.id), event.active.id !== event.over!.id));
  }
  function addPlayer() {
    const colour = PLAYER_COLOURS.find((colour) => !players.some((player) => player.colour === colour.id));
    if (colour && players.length < 6) setPlayers((players) => [...players, { id: crypto.randomUUID(), name: '', colour: colour.id }]);
  }
  return <>
    <div className="rotate-notice"><strong>Catan Tracker</strong><div className="heading-with-info"><strong>Landscape required</strong><Info label="Screen orientation">Turn your iPad to landscape to play.</Info></div>{themeControl}</div>
    <main>{savingError && <div role="status" className="storage-notice"><span>This browser could not save the game.</span><Info label="Saving your game">Keep this page open to retain your progress.</Info></div>}
      {tracker ? <TrackerScreen state={tracker} dispatch={(action) => setTracker((state) => state ? trackerReducer(state, action) : state)} onExit={() => { setTracker(null); setAutomaticRolls(false); }} themeControl={themeControl} />
        : <><header><div className="heading"><span className="eyebrow">Catan Tracker</span><div className="heading-with-info"><h1>Gather your players</h1><Info label="Game setup">Choose your colours. Set the order. Let’s play.</Info></div></div>{themeControl}<span className="player-count">{players.length} / 6 players</span></header>
          <div className="lobby-columns"><section className="lobby-left"><div><div className="heading-with-info"><h2>Players</h2><Info label="Players">{randomized ? 'Tap a colour to change it.' : 'Drag the ≡ handle to reorder. Tap a colour to change it.'}</Info></div></div>
            <div className="lobby-list"><DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={dragEnd}><SortableContext items={players.map((player) => player.id)} strategy={verticalListSortingStrategy}>
              {players.map((player, index) => <LobbyPlayer key={player.id} player={player} index={index} removable={players.length > 3} reorderable={!randomized}
                onName={(name) => setPlayers((players) => players.map((item) => item.id === player.id ? { ...item, name } : item))}
                onColour={() => setColourPlayer(player.id)} onRemove={() => setPlayers((players) => players.filter((item) => item.id !== player.id))} />)}
            </SortableContext></DndContext></div>
            {!keyboard && players.length < 6 && <Button secondary onClick={addPlayer}>+ Add player</Button>}
          </section><aside className="lobby-right"><section className="panel"><div className="heading-with-info"><h2>Ready to settle?</h2><Info label="Starting a game">Choose 3–6 players with names and unique colours, then start the game.</Info></div><p role="status">{error ?? 'Everyone is ready.'}</p><Button disabled={!!error} onClick={() => { if (!error) setTracker(createTracker(startGame(players, randomized), turnDurationSeconds, automaticRolls)); }}>Start Game</Button></section><section className="panel"><div className="heading-with-info"><h2>Turn order</h2><Info label="Turn order">{randomized ? 'We’ll shuffle once when you start the game.' : 'Players take turns in the order shown. Drag their handles to change it.'}</Info></div><label className="switch-row"><span>Randomize order</span><input type="checkbox" role="switch" checked={randomized} onChange={(event) => setRandomized(event.target.checked)} /></label>
            {!randomized && players.map((player, index) => <div className="order-preview" key={player.id}><span>{index + 1}</span><Avatar player={player} /><span>{player.name.trim() || 'Player ' + (index + 1)}</span></div>)}
          </section><section className="panel"><div className="heading-with-info"><h2>Turn timer</h2><Info label="Turn timer"><p id="turn-time-help">Starts when rolling begins and resets for each new turn.</p><p>Tap the timer to pause or resume it. At zero, a chime and alert mark the end of your turn time.</p></Info></div>
            <div className="turn-duration"><label htmlFor="turn-duration">Time per turn</label><output htmlFor="turn-duration">{turnDurationSeconds} seconds</output>
              <input id="turn-duration" type="range" min={MIN_TURN_SECONDS} max={MAX_TURN_SECONDS} step={TURN_SECONDS_STEP} value={turnDurationSeconds}
                aria-describedby="turn-time-help" aria-valuetext={turnDurationSeconds + ' seconds'} onChange={(event) => setTurnDurationSeconds(Number(event.target.value))} />
              <div className="turn-duration-limits"><span>60s</span><span>180s</span></div></div>
          </section><section className="panel"><div className="heading-with-info"><h2>Dice</h2><Info label="Dice">{automaticRolls ? 'Tap Roll die during your turn to roll two dice in the app.' : 'Roll physical dice and tap their total on the number pad.'}</Info></div><label className="switch-row"><span>Automatic dice rolls</span><input type="checkbox" role="switch" checked={automaticRolls} onChange={(event) => setAutomaticRolls(event.target.checked)} /></label>
          </section></aside></div>
        </>}
    </main>
    {chosen && <Dialog title="Choose a colour" help="Choosing a used colour swaps it with that player." onClose={() => setColourPlayer(null)}><div className="colour-grid">{PLAYER_COLOURS.map((colour) => <button key={colour.id} className={'colour-choice' + (colour.id === chosen.colour ? ' selected' : '')} aria-pressed={colour.id === chosen.colour}
      onClick={() => { setPlayers((players) => choosePlayerColour(players, chosen.id, colour.id)); setColourPlayer(null); }}><span style={{ backgroundColor: colour.hex }}>{colour.id === chosen.colour ? '✓' : ''}</span>{colour.name}</button>)}</div><Button secondary onClick={() => setColourPlayer(null)}>Cancel</Button></Dialog>}
  </>;
}
