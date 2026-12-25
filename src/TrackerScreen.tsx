import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { BuildingEditor } from './BuildingEditor';
import { RobberDialog } from './RobberDialog';
import { TurnTimer } from './TurnTimer';
import { rollDice } from './game';
import { adjacentHexLabel, calculatePoints, currentTurnRoll, DICE_NUMBERS, hexNeighbours, placementOrder, placementProgress, RESOURCES, trackerReducer, type Building, type ResourceCounts, type TrackerAction, type TrackerState } from './tracker';
import { Avatar, BuildingIcon, Button, HexCard, Info, RobberIcon } from './ui';

const SECTION_TABS = [{ id: 'settlements', label: 'Settlements' }, { id: 'roads', label: 'Roads' }, { id: 'knights', label: 'Knights' }] as const;
type SectionTab = typeof SECTION_TABS[number]['id'];

function Production({ counts, blocked }: { counts: ResourceCounts; blocked?: ResourceCounts }) {
  const resources = RESOURCES.filter((resource) => counts[resource.id] > 0);
  const blockedResources = RESOURCES.filter((resource) => (blocked?.[resource.id] ?? 0) > 0);
  return <div className="production-chips">{resources.map((resource) => <span key={resource.id} className="production-chip">
    <span className="resource-dot" style={{ backgroundColor: resource.colour }} />{counts[resource.id]} {resource.name}
  </span>)}{blockedResources.map((resource) => <span key={'blocked-' + resource.id} className="production-chip blocked-production">
    <span className="resource-dot" style={{ backgroundColor: resource.colour }} /><del>{blocked![resource.id]} {resource.name}</del><small>Blocked by robber</small>
  </span>)}{resources.length === 0 && blockedResources.length === 0 && <small>No resources</small>}</div>;
}

export function TrackerScreen({ state, dispatch, onExit, themeControl }: { state: TrackerState; dispatch: (action: TrackerAction) => void; onExit: () => void; themeControl: ReactNode }) {
  const [section, setSection] = useState<SectionTab>('settlements');
  const tabId = useId();
  const [selectedId, setSelectedId] = useState(state.players[state.turnIndex].id);
  const [editor, setEditor] = useState<{ key: number; playerId: string; building: Building | null } | null>(null);
  const [robber, setRobber] = useState<{ knightPlayerId?: string; sourceRollId?: number } | null>(null);
  const nextEditor = useRef(1);
  const rollSection = useRef<HTMLElement>(null);
  const selected = state.players.find((player) => player.id === selectedId)!;
  const active = state.players[state.turnIndex];
  const placing = state.phase === 'placement';
  const activeSection = placing && section === 'knights' ? 'settlements' : section;
  const progress = placementProgress(state);
  const canEdit = !placing || selectedId === active.id;
  const buildings = state.buildings.filter((building) => building.playerId === selectedId);
  const points = calculatePoints(state);
  const last = currentTurnRoll(state);
  const roller = state.players.find((player) => player.id === last?.playerId);
  const holder = state.players.find((player) => player.id === state.longestRoadPlayerId);
  const ownsRoad = holder?.id === selectedId;
  const armyHolder = state.players.find((player) => player.id === state.largestArmyPlayerId);
  const blocked = state.hexes.find((hex) => hex.id === state.robberHexId);
  const affected = blocked ? hexNeighbours(state, blocked.id) : [];
  const roadControls = <div className="actions"><button className="icon-button" aria-label={(placing ? 'Remove a setup road for ' : 'Decrease longest road length for ') + selected.name} disabled={!canEdit || state.roads[selectedId] === 0} onClick={() => dispatch({ type: 'roads', playerId: selectedId, amount: -1 })}>−</button>
    <strong className="road-count" aria-label={selected.name + (placing ? ' setup roads' : ' longest road length')}>{state.roads[selectedId]}</strong>
    <button className="icon-button" aria-label={(placing ? 'Place a setup road for ' : 'Increase longest road length for ') + selected.name} disabled={!canEdit || placing && state.roads[selectedId] >= progress.requiredCount} onClick={() => dispatch({ type: 'roads', playerId: selectedId, amount: 1 })}>+</button></div>;
  function openEditor(building: Building | null, playerId = selectedId) { setEditor({ key: nextEditor.current++, playerId, building }); }
  function advance() {
    if (!placing && !last) {
      dispatch({ type: 'acknowledgeTurnTimer' });
      const panel = rollSection.current;
      if (panel) {
        panel.scrollIntoView({ block: 'nearest' });
        panel.getAnimations().forEach((animation) => animation.cancel());
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          panel.animate([{ boxShadow: 'inset 0 0 0 3px var(--accent)' }, { boxShadow: 'inset 0 0 0 3px var(--accent)' }], { duration: 600 });
        } else {
          panel.animate([0, -6, 6, -4, 4, 0].map((offset) => ({ transform: 'translateX(' + offset + 'px)' })), { duration: 400, easing: 'ease-in-out' });
        }
      }
      return;
    }
    const next = trackerReducer(state, { type: 'nextTurn' });
    if (next !== state) { setSelectedId(next.players[next.turnIndex].id); dispatch({ type: 'nextTurn' }); }
  }
  function navigateTabs(event: KeyboardEvent<HTMLDivElement>) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]:not(:disabled)'));
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (index < 0) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length;
    buttons[next].click(); buttons[next].focus();
  }
  return <>
    <header><div className="heading"><span className="eyebrow">{placing ? 'Setup phase · Placement ' + (state.placementStep + 1) + '/' + state.players.length * 2 : 'Playing · Turn ' + state.turnNumber}</span>
      <h1 className="with-avatar"><Avatar player={active} />{active.name}’s {placing ? 'placement' : 'turn'}</h1></div>
      {themeControl}
      {!placing && state.turnTimer?.deadline != null && <TurnTimer key={state.turnNumber + ':' + state.turnTimer.deadline + ':' + state.turnTimer.pausedRemainingMs} deadline={state.turnTimer.deadline} acknowledged={state.turnTimer.acknowledged}
        pausedRemainingMs={state.turnTimer.pausedRemainingMs} onToggle={() => dispatch({ type: 'toggleTurnTimer' })}
        playerName={active.name} dialogOpen={!!editor || !!robber} onNext={advance} onAcknowledge={() => dispatch({ type: 'acknowledgeTurnTimer' })} />}
      <Button disabled={placing && !progress.ready} onClick={advance}>{placing ? state.placementStep === state.players.length * 2 - 1 ? 'Start rolling' : 'Next placement' : 'Next turn'}</Button>
      <Button secondary onClick={() => { if (window.confirm('End this game and return to the lobby? Roads, buildings, and roll history will be cleared.')) onExit(); }}>End game</Button>
    </header>
    <div className="game-columns"><section className="game-left">
      {placing && <section className="panel"><div className="heading-with-info"><h2>Setup phase · Round {state.placementStep < state.players.length ? '1' : '2'} of 2</h2><Info label="Setup placement">{active.name} places one village and one road.</Info></div>
        <div className="actions setup-checks"><span>{progress.villagePlaced ? '✓ Village placed' : '○ Place a village'}</span><span>{progress.roadPlaced ? '✓ Road placed' : '○ Place a road'}</span></div>
        <small>Remaining: {placementOrder(state.players).slice(state.placementStep).map((id, index) => <span key={index}>
          {index > 0 ? ' → ' : ''}{index === 0 ? <strong>{state.players.find((player) => player.id === id)!.name}</strong> : state.players.find((player) => player.id === id)!.name}
        </span>)}</small>{!canEdit && <Button secondary onClick={() => setSelectedId(active.id)}>View {active.name}</Button>}
      </section>}
      {!placing && (last ? <section className="panel"><div className="panel-heading"><div className="heading-with-info"><h2>{roller?.name} Rolled: {last.total}</h2><Info label="Roll results">{last.total === 7 ? 'No resources are produced on a 7. Choose Move robber to move it.' : 'Resources produced by this roll. Resources blocked by the robber are crossed out.'}</Info></div><div className="actions">
        {last.total === 7 && <Button onClick={() => setRobber({ sourceRollId: last.id })}>Move robber</Button>}<Button secondary onClick={() => dispatch({ type: 'undoRoll' })}>Undo roll</Button></div></div>
        {last.total === 7 && <p>Robber roll — no resources produced.</p>}
        {last.total !== 7 && state.players.map((player) => <div className="production-row" key={player.id}><div className="production-player"><Avatar player={player} /><strong>{player.name}</strong></div><Production counts={last.production[player.id]} blocked={last.blockedProduction?.[player.id]} /></div>)}
      </section> : <section ref={rollSection} className="panel no-roll" role="status"><strong>{active.name} has not rolled yet.</strong>
        {state.automaticRolls && <Button onClick={() => dispatch({ type: 'roll', total: rollDice() })}>Roll die</Button>}
      </section>)}
      <div className="quick-actions" role="group" aria-label={'Quick actions for ' + active.name}>
        <div className="quick-actions-player"><Avatar player={active} /><strong>{active.name}’s quick actions</strong></div>
        <div className="actions"><Button secondary disabled={placing && state.buildings.filter((building) => building.playerId === active.id).length >= progress.requiredCount} onClick={() => { setSelectedId(active.id); setSection('settlements'); openEditor(null, active.id); }}>Add village</Button>
          <Button secondary disabled={placing && state.roads[active.id] >= progress.requiredCount} onClick={() => { setSelectedId(active.id); setSection('roads'); dispatch({ type: 'roads', playerId: active.id, amount: 1 }); }}>{placing ? 'Place road' : 'Add to longest road'}</Button>
          {!placing && <Button secondary onClick={() => { setSelectedId(active.id); setSection('knights'); setRobber({ knightPlayerId: active.id }); }}>Play knight card</Button>}</div>
      </div>
      <div className="section-tabs" role="tablist" aria-label="Player sections" onKeyDown={navigateTabs}>{SECTION_TABS.map((tab) => <button key={tab.id} type="button" role="tab"
        id={tabId + '-' + tab.id + '-tab'} aria-controls={tabId + '-' + tab.id + '-panel'} aria-selected={activeSection === tab.id} tabIndex={activeSection === tab.id ? 0 : -1}
        disabled={placing && tab.id === 'knights'} onClick={() => setSection(tab.id)}>{tab.label}</button>)}</div>
      {activeSection === 'roads' && <section className="panel" role="tabpanel" id={tabId + '-roads-panel'} aria-labelledby={tabId + '-roads-tab'}><div className="panel-heading"><div className="heading-with-info"><h2 className="with-avatar"><Avatar player={selected} />{selected.name}’s {placing ? 'setup roads' : 'longest road'}</h2>
        <Info label={placing ? 'Setup roads' : 'Longest road'}>{placing ? 'Place one road for each setup placement.' : 'Set the length of this player’s longest continuous road. At least 5 connected roads are needed to mark Longest Road.'}</Info></div>{roadControls}</div>
        {!placing &&
        <div className="panel-heading"><small>Longest Road · {holder ? holder.name + ' (+2 points)' : 'Unclaimed'}</small>
          <Button secondary disabled={!ownsRoad && state.roads[selectedId] < 5} onClick={() => dispatch({ type: 'longestRoad', playerId: ownsRoad ? null : selectedId })}>{ownsRoad ? 'Remove Longest Road' : 'Mark Longest Road'}</Button></div>}
      </section>}
      {activeSection === 'knights' && <section className="panel" role="tabpanel" id={tabId + '-knights-panel'} aria-labelledby={tabId + '-knights-tab'}><div className="panel-heading"><div className="heading-with-info"><h2 className="with-avatar"><Avatar player={selected} />{selected.name}’s knights</h2><Info label="Knights">Count knights played. At least 3 are needed. The holder keeps the bonus on a tie.</Info></div>
        <div className="actions"><button className="icon-button" aria-label={'Remove a played knight for ' + selected.name} disabled={state.knights[selectedId] === 0} onClick={() => dispatch({ type: 'knights', playerId: selectedId, amount: -1 })}>−</button>
          <strong className="road-count" aria-label={selected.name + ' played knights'}>{state.knights[selectedId]}</strong><button className="icon-button" aria-label={'Add a played knight for ' + selected.name} onClick={() => dispatch({ type: 'knights', playerId: selectedId, amount: 1 })}>+</button></div>
      </div><div className="panel-heading"><small>Largest Army · {armyHolder ? armyHolder.name + ' (+2 points)' : 'Unclaimed'}</small><Button onClick={() => setRobber({ knightPlayerId: selectedId })}>Play knight</Button></div>
      </section>}
      {activeSection === 'settlements' && <section className="settlements-tab" role="tabpanel" id={tabId + '-settlements-panel'} aria-labelledby={tabId + '-settlements-tab'}>
        <div className="panel-heading"><div className="heading-with-info"><h2>Villages & cities</h2><Info label="Settlements">Add {selected.name}’s villages and their adjacent production tiles.</Info></div><Button disabled={!canEdit || placing && buildings.length >= progress.requiredCount} onClick={() => openEditor(null)}>+ Add village</Button></div>
        {buildings.length === 0 && <section className="panel"><h2>No settlements yet</h2></section>}
        {buildings.map((building) => <section key={building.id} className="panel"><div className="panel-heading"><div><span className="eyebrow">{building.kind === 'city' ? 'City' : 'Village'}</span><h2>{building.label}</h2></div>
          <div className="actions"><Button secondary disabled={placing} onClick={() => dispatch({ type: 'buildingKind', id: building.id, kind: building.kind === 'village' ? 'city' : 'village' })}>
            <span className="building-change-content">{building.kind === 'village' ? 'Upgrade' : 'Downgrade'}<BuildingIcon kind={building.kind === 'village' ? 'city' : 'village'} player={selected} /></span>
          </Button>
            <button type="button" className="icon-button" aria-label={'Edit ' + building.label} title={'Edit ' + building.label} disabled={!canEdit} onClick={() => openEditor(building)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m16 3 5 5-12 12-6 1 1-6Z" /><path d="m14 5 5 5" /></svg>
            </button><button type="button" className="icon-button" aria-label={'Remove ' + building.label} title={'Remove ' + building.label} disabled={!canEdit} onClick={() => { if (window.confirm('Remove ' + building.label + '?')) dispatch({ type: 'removeBuilding', id: building.id }); }}>×</button></div></div>
          <div className="tile-grid">{building.hexIds.map((id) => <HexCard key={id} hex={state.hexes.find((hex) => hex.id === id)!}
            neighbours={hexNeighbours(state, id)} label={adjacentHexLabel(building.hexIds, id)} blocked={id === state.robberHexId} />)}
            {building.hexIds.length === 0 && <small>No production tiles</small>}</div>
        </section>)}</section>}
    </section><aside className="game-right"><section className="panel players-panel"><h2>Players · turn order</h2><div className="player-list">
      {state.players.map((player, index) => <button key={player.id} className={'player-row' + (selectedId === player.id ? ' selected' : '')} aria-pressed={selectedId === player.id} onClick={() => setSelectedId(player.id)}>
        <span>{index + 1}</span><Avatar player={player} /><div className="player-details"><strong>{player.name}</strong>
          <small className="player-stat">{placing ? state.roads[player.id] + ' setup roads' : 'Longest road: ' + state.roads[player.id]}</small>
          <small className="player-stat">Buildings: {state.buildings.filter((building) => building.playerId === player.id).length}</small>
          <small className="player-stat">Knights: {state.knights[player.id]}</small>
          {points[player.id].longestRoadPoints > 0 && <small className="tag">Longest Road +2</small>}
          {points[player.id].largestArmyPoints > 0 && <small className="tag">Largest Army +2</small>}</div>
        <div className="score-column"><strong>{points[player.id].total} pt</strong>{index === state.turnIndex && <small className="tag">{placing ? 'PLACE' : 'TURN'}</small>}</div>
      </button>)}
    </div></section>{placing ? <section className="panel"><div className="heading-with-info"><h2>Setup phase</h2><Info label="Starting the game">Rolling starts after everyone places two villages and two roads.</Info></div></section>
      : <>{!state.automaticRolls && <section className="panel"><h2>Record a roll</h2><div className="number-pad">{DICE_NUMBERS.map((number) => <button key={number} className={number === 7 ? 'roll-seven' : undefined} aria-label={'Record dice roll ' + number} aria-pressed={last?.total === number} onClick={() => dispatch({ type: 'roll', total: number })}>{number}</button>)}</div>
      </section>}<section className="panel robber-panel" aria-label="Robber">
          <div className="robber-details"><h2 className="robber-title"><RobberIcon />Robber</h2>{blocked ? <HexCard hex={blocked} neighbours={affected} blocked /> : <div className="hex-card desert"><strong>Untracked hex</strong><small>No production blocked</small></div>}
          </div>
          <Button secondary onClick={() => setRobber({})}>Move robber</Button>
        </section></>}
      </aside></div>
    {editor && <BuildingEditor key={editor.key} state={state} playerId={editor.playerId} building={editor.building} onClose={() => setEditor(null)} onSave={(action) => { dispatch(action); setEditor(null); }} />}
    {robber && <RobberDialog state={state} knightPlayerId={robber.knightPlayerId} sourceRollId={robber.sourceRollId} initialRecordSeven={false} onClose={() => setRobber(null)} onConfirm={(action) => { dispatch(action); setRobber(null); }} />}
  </>;
}
