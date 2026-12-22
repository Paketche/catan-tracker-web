import { useState } from 'react';
import { hexNeighbours, nextAvailableHexNumber, robberHexChoices, type HexTile, type Resource, type TrackerAction, type TrackerState } from './tracker';
import { AddHexCard, Button, Dialog, HexCard, HexFields } from './ui';

export function RobberDialog({ state, onClose, onConfirm }: { state: TrackerState; onClose: () => void; onConfirm: (action: TrackerAction) => void }) {
  const [target, setTarget] = useState(state.robberHexId);
  const [seven, setSeven] = useState(true);
  const [created, setCreated] = useState<HexTile[]>([]);
  const [adding, setAdding] = useState(false);
  const [number, setNumber] = useState<number | null>(null);
  const [resource, setResource] = useState<Resource | null>(null);
  const choices = [...robberHexChoices(state), ...created].sort((a, b) => a.number - b.number);
  function closeForm() { setAdding(false); setNumber(null); setResource(null); }
  function add() {
    if (number === null || resource === null) return;
    const index = nextAvailableHexNumber([...state.hexes, ...created], state.nextHexId);
    const hex = { id: 'hex-' + index, label: 'Hex ' + index, number, resource };
    setCreated((created) => [...created, hex]); setTarget(hex.id); closeForm();
  }
  return <Dialog title="Move the robber" onClose={onClose}>
    <label className="switch-row"><span>Record a roll of 7</span><input type="checkbox" role="switch" checked={seven} onChange={(event) => setSeven(event.target.checked)} /></label>
    <p>{seven ? 'No resources are produced on a 7. Choose the robber’s new hex.' : 'Move the robber after a knight without recording another roll.'}</p>
    <div className="tile-grid"><button className={'hex-card desert' + (target === null ? ' selected' : '')} aria-pressed={target === null} onClick={() => setTarget(null)}>Desert / no productive tile</button>
      {choices.map((hex) => <HexCard key={hex.id} hex={hex} neighbours={hexNeighbours(state, hex.id)} selected={target === hex.id} onClick={() => setTarget(hex.id)} />)}
      {!adding && <AddHexCard onClick={() => { closeForm(); setAdding(true); }} />}
    </div>
    {adding && <section className="new-section"><h3>Add hex</h3><HexFields number={number} resource={resource} onNumber={setNumber} onResource={setResource} />
      <div className="actions"><Button disabled={number === null || resource === null} onClick={add}>Add</Button><Button secondary onClick={closeForm}>Cancel</Button></div></section>}
    <div className="actions"><Button disabled={adding} onClick={() => onConfirm({ type: 'robber', hexId: target, recordSeven: seven, newHexes: created })}>{seven ? 'Record' : 'Move robber'}</Button>
      <Button secondary onClick={onClose}>Cancel</Button></div>
  </Dialog>;
}
