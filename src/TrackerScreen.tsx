import { useRef, useState } from 'react';
import { BuildingEditor } from './BuildingEditor';
import { RobberDialog } from './RobberDialog';
import { adjacentHexLabel, calculatePoints, hexNeighbours, placementOrder, placementProgress, RESOURCES, ROLL_NUMBERS, trackerReducer, type Building, type ResourceCounts, type TrackerAction, type TrackerState } from './tracker';
import { Avatar, Button, HexCard, RobberIcon } from './ui';

function Production({ counts, blocked }: { counts: ResourceCounts; blocked?: ResourceCounts }) {
  const resources = RESOURCES.filter((resource) => counts[resource.id] > 0);
  const blockedResources = RESOURCES.filter((resource) => (blocked?.[resource.id] ?? 0) > 0);
  return <div className="production-chips">{resources.map((resource) => <span key={resource.id} className="production-chip">
    <span className="resource-dot" style={{ backgroundColor: resource.colour }} />{counts[resource.id]} {resource.name}
  </span>)}{blockedResources.map((resource) => <span key={'blocked-' + resource.id} className="production-chip blocked-production">
    <span className="resource-dot" style={{ backgroundColor: resource.colour }} /><del>{blocked![resource.id]} {resource.name}</del><small>Blocked by robber</small>
  </span>)}{resources.length === 0 && blockedResources.length === 0 && <small>No resources</small>}</div>;
}

export function TrackerScreen({ state, dispatch, onExit }: { state: TrackerState; dispatch: (action: TrackerAction) => void; onExit: () => void }) {
  const [selectedId, setSelectedId] = useState(state.players[state.turnIndex].id);
  const [editor, setEditor] = useState<{ key: number; playerId: string; building: Building | null } | null>(null);
  const [robber, setRobber] = useState<{ knightPlayerId?: string } | null>(null);
  const nextEditor = useRef(1);
  const selected = state.players.find((player) => player.id === selectedId)!;
  const active = state.players[state.turnIndex];
  const placing = state.phase === 'placement';
  const progress = placementProgress(state);
  const canEdit = !placing || selectedId === active.id;
  const buildings = state.buildings.filter((building) => building.playerId === selectedId);
  const points = calculatePoints(state);
  const last = state.rolls.at(-1);
  const holder = state.players.find((player) => player.id === state.longestRoadPlayerId);
  const ownsRoad = holder?.id === selectedId;
  const armyHolder = state.players.find((player) => player.id === state.largestArmyPlayerId);
  const blocked = state.hexes.find((hex) => hex.id === state.robberHexId);
  const affected = blocked ? hexNeighbours(state, blocked.id) : [];
  function openEditor(building: Building | null) { setEditor({ key: nextEditor.current++, playerId: selectedId, building }); }
  function advance() { const next = trackerReducer(state, { type: 'nextTurn' }); if (next !== state) { setSelectedId(next.players[next.turnIndex].id); dispatch({ type: 'nextTurn' }); } }
  return <>
    <header><div className="heading"><span className="eyebrow">{placing ? 'Setup phase · Placement ' + (state.placementStep + 1) + '/' + state.players.length * 2 : 'Playing · Turn ' + state.turnNumber}</span>
      <h1>{active.name}’s {placing ? 'placement' : 'turn'}</h1></div>
      <Button disabled={placing && !progress.ready} onClick={advance}>{placing ? state.placementStep === state.players.length * 2 - 1 ? 'Start rolling' : 'Next placement' : 'Next turn'}</Button>
      <Button secondary onClick={() => { if (window.confirm('End this game and return to the lobby? Roads, buildings, and roll history will be cleared.')) onExit(); }}>End game</Button>
    </header>
    <div className="game-columns"><section className="game-left">
      {placing && <section className="panel"><h2>Setup phase · Round {state.placementStep < state.players.length ? '1' : '2'} of 2</h2>
        <p>{active.name} places one village and one road.</p>
        <div className="actions setup-checks"><span>{progress.villagePlaced ? '✓ Village placed' : '○ Place a village'}</span><span>{progress.roadPlaced ? '✓ Road placed' : '○ Place a road'}</span></div>
        <small>Remaining: {placementOrder(state.players).slice(state.placementStep).map((id, index) => <span key={index}>
          {index > 0 ? ' → ' : ''}{index === 0 ? <strong>{state.players.find((player) => player.id === id)!.name}</strong> : state.players.find((player) => player.id === id)!.name}
        </span>)}</small>{!canEdit && <Button secondary onClick={() => setSelectedId(active.id)}>View {active.name}</Button>}
      </section>}
      {last && <section className="panel"><div className="panel-heading"><h2>Roll: {last.total}</h2><Button secondary onClick={() => dispatch({ type: 'undoRoll' })}>Undo roll</Button></div>
        <p>{last.total === 7 ? 'Robber roll — no resources produced.' : 'Resources produced by this roll'}</p>
        {state.players.map((player) => <div className="production-row" key={player.id}><div className="production-player"><Avatar player={player} /><strong>{player.name}</strong></div><Production counts={last.production[player.id]} blocked={last.blockedProduction?.[player.id]} /></div>)}
      </section>}
      <section className="panel"><div className="panel-heading"><h2 className="with-avatar"><Avatar player={selected} />{selected.name}’s roads</h2>
        <div className="actions"><button className="icon-button" aria-label={'Remove a road for ' + selected.name} disabled={!canEdit || state.roads[selectedId] === 0} onClick={() => dispatch({ type: 'roads', playerId: selectedId, amount: -1 })}>−</button>
          <strong className="road-count">{state.roads[selectedId]}</strong><button className="icon-button" aria-label={'Add a road for ' + selected.name} disabled={!canEdit || placing && state.roads[selectedId] >= progress.requiredCount} onClick={() => dispatch({ type: 'roads', playerId: selectedId, amount: 1 })}>+</button></div>
      </div>{!placing && <><div className="panel-heading"><small>Longest Road · {holder ? holder.name + ' (+2 points)' : 'Unclaimed'}</small>
        <Button secondary disabled={!ownsRoad && state.roads[selectedId] < 5} onClick={() => dispatch({ type: 'longestRoad', playerId: ownsRoad ? null : selectedId })}>{ownsRoad ? 'Remove Longest Road' : 'Mark Longest Road'}</Button></div>
        {!ownsRoad && state.roads[selectedId] < 5 && <small>At least 5 roads are needed to mark Longest Road.</small>}</>}
      </section>
      {!placing && <section className="panel"><div className="panel-heading"><h2 className="with-avatar"><Avatar player={selected} />{selected.name}’s knights</h2>
        <div className="actions"><button className="icon-button" aria-label={'Remove a played knight for ' + selected.name} disabled={state.knights[selectedId] === 0} onClick={() => dispatch({ type: 'knights', playerId: selectedId, amount: -1 })}>−</button>
          <strong className="road-count" aria-label={selected.name + ' played knights'}>{state.knights[selectedId]}</strong><button className="icon-button" aria-label={'Add a played knight for ' + selected.name} onClick={() => dispatch({ type: 'knights', playerId: selectedId, amount: 1 })}>+</button>
          <Button onClick={() => setRobber({ knightPlayerId: selectedId })}>Play knight</Button></div>
      </div><small>Largest Army · {armyHolder ? armyHolder.name + ' (+2 points)' : 'Unclaimed'}</small>
        <small>Count knights played. At least 3 are needed. The holder keeps the bonus on a tie.</small>
      </section>}
      <div className="panel-heading"><h2>Villages & cities</h2><Button disabled={!canEdit || placing && buildings.length >= progress.requiredCount} onClick={() => openEditor(null)}>+ Add village</Button></div>
      {buildings.length === 0 && <section className="panel"><h2>Place your first villages</h2><p>Add {selected.name}’s villages and their adjacent production tiles.</p></section>}
      {buildings.map((building) => <section key={building.id} className="panel"><div className="panel-heading"><div><span className="eyebrow">{building.kind === 'city' ? 'City' : 'Village'} · {building.kind === 'city' ? '2 resources' : '1 resource'} per tile</span><h2>{building.label}</h2></div>
        <button className="icon-button" aria-label={'Remove ' + building.label} disabled={!canEdit} onClick={() => { if (window.confirm('Remove ' + building.label + '?')) dispatch({ type: 'removeBuilding', id: building.id }); }}>×</button></div>
        <div className="tile-grid">{building.hexIds.map((id) => <HexCard key={id} hex={state.hexes.find((hex) => hex.id === id)!}
          neighbours={hexNeighbours(state, id)} label={adjacentHexLabel(building.hexIds, id)} blocked={id === state.robberHexId} />)}
          {building.hexIds.length === 0 && <small>No production tiles</small>}</div>
        <div className="actions"><Button secondary disabled={!canEdit} onClick={() => openEditor(building)}>Edit</Button>
          <Button secondary disabled={placing} onClick={() => dispatch({ type: 'buildingKind', id: building.id, kind: building.kind === 'village' ? 'city' : 'village' })}>{building.kind === 'village' ? 'Upgrade to city' : 'Change back to village'}</Button></div>
      </section>)}
    </section><aside className="game-right"><section className="panel players-panel"><h2>Players · turn order</h2><div className="player-list">
      {state.players.map((player, index) => <button key={player.id} className={'player-row' + (selectedId === player.id ? ' selected' : '')} aria-pressed={selectedId === player.id} onClick={() => setSelectedId(player.id)}>
        <span>{index + 1}</span><Avatar player={player} /><div className="player-details"><strong>{player.name}</strong><small>{state.roads[player.id]} roads · {state.buildings.filter((building) => building.playerId === player.id).length} buildings · {state.knights[player.id]} knights</small>
          {points[player.id].longestRoadPoints > 0 && <small className="tag">Longest Road +2</small>}
          {points[player.id].largestArmyPoints > 0 && <small className="tag">Largest Army +2</small>}</div>
        <div className="score-column"><strong>{points[player.id].total} pt</strong>{index === state.turnIndex && <small className="tag">{placing ? 'PLACE' : 'TURN'}</small>}</div>
      </button>)}
    </div></section>{placing ? <section className="panel"><h2>Setup phase</h2><p>Rolling starts after everyone places two villages and two roads.</p></section>
      : <><section className="panel"><h2>Record a roll</h2><div className="number-pad">{ROLL_NUMBERS.map((number) => <button key={number} aria-label={'Record dice roll ' + number} aria-pressed={last?.total === number} onClick={() => dispatch({ type: 'roll', total: number })}>{number}</button>)}</div>
      </section><section className="panel robber-panel" aria-label="Robber"><div className="panel-heading"><h2 className="with-avatar"><RobberIcon />Robber</h2><Button secondary onClick={() => setRobber({})}>Move robber</Button></div>
        <div className="robber-details">{blocked ? <HexCard hex={blocked} neighbours={affected} blocked /> : <div className="hex-card desert"><strong>Desert</strong><small>No production blocked</small></div>}
          <div className="robber-affected"><small>Affected players</small>{affected.length ? affected.map(({ player }) => <div className="robber-player" key={player.id}><Avatar player={player} small /><small>{player.name}</small></div>) : <small>None</small>}</div>
        </div>
      </section></>}
    </aside></div>
    {editor && <BuildingEditor key={editor.key} state={state} playerId={editor.playerId} building={editor.building} onClose={() => setEditor(null)} onSave={(action) => { dispatch(action); setEditor(null); }} />}
    {robber && <RobberDialog state={state} knightPlayerId={robber.knightPlayerId} initialRecordSeven={false} onClose={() => setRobber(null)} onConfirm={(action) => { dispatch(action); setRobber(null); }} />}
  </>;
}
