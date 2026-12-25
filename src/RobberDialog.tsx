import { useState } from 'react';
import { desertLimit, hexNeighbours, nextAvailableHexNumber, robberHexChoices, type HexTile, type HexResource, type TrackerAction, type TrackerState } from './tracker';
import { AddHexCard, Button, Dialog, HexCard, HexFields, Info } from './ui';

export function RobberDialog({ state, knightPlayerId, sourceRollId, initialRecordSeven = true, onClose, onConfirm }: { state: TrackerState; knightPlayerId?: string; sourceRollId?: number; initialRecordSeven?: boolean; onClose: () => void; onConfirm: (action: TrackerAction) => void }) {
  const [target, setTarget] = useState(state.robberHexId);
  const [seven, setSeven] = useState(!knightPlayerId && sourceRollId === undefined && initialRecordSeven);
  const [created, setCreated] = useState<HexTile[]>([]);
  const [adding, setAdding] = useState(false);
  const [number, setNumber] = useState<number | null>(null);
  const [resource, setResource] = useState<HexResource | null>(null);
  const choices = [...robberHexChoices(state), ...created].sort((a, b) => (a.number ?? 13) - (b.number ?? 13));
  const desertFull = resource === 'desert' && [...state.hexes, ...created].filter((hex) => hex.resource === 'desert').length >= desertLimit(state.players.length);
  const canAdd = resource !== null && (resource === 'desert' || number !== null) && !desertFull;
  function closeForm() { setAdding(false); setNumber(null); setResource(null); }
  function add() {
    if (!canAdd || resource === null) return;
    const index = nextAvailableHexNumber([...state.hexes, ...created], state.nextHexId);
    const hex = { id: 'hex-' + index, label: 'Hex ' + index, number, resource };
    setCreated((created) => [...created, hex]); setTarget(hex.id); closeForm();
  }
  return <Dialog title="Move the robber" help={knightPlayerId ? 'Choose the robber’s new hex. Confirming adds one played knight for ' + state.players.find((player) => player.id === knightPlayerId)!.name + '.' : seven ? 'No resources are produced on a 7. Choose the robber’s new hex.' : 'Move the robber without recording another roll.'} onClose={onClose}>
    {!knightPlayerId && sourceRollId === undefined && <label className="switch-row"><span>Record a roll of 7</span><input type="checkbox" role="switch" checked={seven} onChange={(event) => setSeven(event.target.checked)} /></label>}
    <div className="tile-grid">
      {choices.map((hex) => <HexCard key={hex.id} hex={hex} neighbours={hexNeighbours(state, hex.id)} selected={target === hex.id} onClick={() => setTarget(hex.id)} />)}
      {!adding && <AddHexCard onClick={() => { closeForm(); setAdding(true); }} />}
    </div>
    {adding && <section className="new-section"><h3>Add hex</h3><HexFields number={number} resource={resource} onNumber={setNumber} onResource={(value) => { setResource(value); if (value === 'desert') setNumber(null); }} />
      {desertFull && <div className="heading-with-info"><small role="status">Desert limit reached.</small><Info label="Desert limit">All {desertLimit(state.players.length)} desert hexes are already added. Choose an existing desert above.</Info></div>}
      <div className="actions"><Button disabled={!canAdd} onClick={add}>Add</Button><Button secondary onClick={closeForm}>Cancel</Button></div></section>}
    <div className="actions"><Button disabled={adding || target === null || !choices.some((hex) => hex.id === target)} onClick={() => onConfirm(knightPlayerId ? { type: 'playKnight', playerId: knightPlayerId, hexId: target, newHexes: created } : { type: 'robber', hexId: target, recordSeven: seven, newHexes: created, sourceRollId })}>{knightPlayerId ? 'Play knight' : seven ? 'Record' : 'Move robber'}</Button>
      <Button secondary onClick={onClose}>Cancel</Button></div>
  </Dialog>;
}
