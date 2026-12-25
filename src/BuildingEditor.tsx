import { useState } from 'react';
import { adjacentHexes, adjacentHexLabel, desertLimit, existingHexSuggestions, hexNeighbours, nextAvailableHexNumber, type Building, type HexTile, type HexResource, type TrackerAction, type TrackerState } from './tracker';
import { AddHexCard, Button, Dialog, HexCard, HexFields, Info } from './ui';

export function BuildingEditor({ state, playerId, building, onClose, onSave }: {
  state: TrackerState; playerId: string; building: Building | null; onClose: () => void; onSave: (action: TrackerAction) => void;
}) {
  const [ids, setIds] = useState([...(building?.hexIds ?? [])]);
  const [created, setCreated] = useState<HexTile[]>([]);
  const [updates, setUpdates] = useState<Record<string, HexTile>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [number, setNumber] = useState<number | null>(null);
  const [resource, setResource] = useState<HexResource | null>(null);
  const hexes = [...state.hexes.map((hex) => updates[hex.id] ?? hex), ...created];
  const draftBuilding: Building = { id: building?.id ?? 'building-' + state.nextBuildingId, playerId, label: building?.label ?? '', kind: building?.kind ?? 'village', hexIds: ids };
  const neighbourState = { players: state.players, buildings: [...state.buildings.filter((item) => item.id !== building?.id), draftBuilding] };
  const suggestions = existingHexSuggestions(state, ids, number, resource, building?.id);
  const desertFull = resource === 'desert' && hexes.filter((hex) => hex.id !== editingId && hex.resource === 'desert').length >= desertLimit(state.players.length);
  const canSave = resource !== null && (resource === 'desert' || number !== null) && !desertFull;

  function closeForm() { setEditingId(null); setNumber(null); setResource(null); setAdding(false); }
  function edit(hex: HexTile) { setEditingId(hex.id); setNumber(hex.number); setResource(hex.resource); setAdding(true); }
  function saveHex() {
    if (!canSave || resource === null) return;
    if (editingId) {
      const hex = { ...hexes.find((hex) => hex.id === editingId)!, number, resource };
      if (created.some((hex) => hex.id === editingId)) setCreated((hexes) => hexes.map((item) => item.id === editingId ? hex : item));
      else setUpdates((updates) => ({ ...updates, [editingId]: hex }));
    } else {
      if (ids.length >= 3) return;
      const index = nextAvailableHexNumber(hexes, state.nextHexId);
      const hex = { id: 'hex-' + index, label: 'Hex ' + index, number, resource };
      setCreated((created) => [...created, hex]); setIds((ids) => [...ids, hex.id]);
    }
    closeForm();
  }
  function removeHex() {
    if (!editingId) return;
    setIds((ids) => ids.filter((id) => id !== editingId));
    setCreated((hexes) => hexes.filter((hex) => hex.id !== editingId));
    setUpdates((updates) => { const next = { ...updates }; delete next[editingId]; return next; });
    closeForm();
  }

  return <Dialog title={building ? 'Edit ' + building.label : 'Add a village'} help="Select up to three hexes, including desert. Tap an added hex to edit or remove it. Sea needs no entry." onClose={onClose}>
    <h3>Adjacent hexes · {ids.length}/3</h3>
    <div className="tile-grid">{adjacentHexes(hexes, ids).map((hex) => <HexCard key={hex.id} hex={hex} selected
      label={adjacentHexLabel(ids, hex.id)} neighbours={hexNeighbours(neighbourState, hex.id)} blocked={hex.id === state.robberHexId} onClick={() => edit(hex)} />)}
      {!adding && ids.length < 3 && <AddHexCard onClick={() => { closeForm(); setAdding(true); }} />}
    </div>
    {adding && <div className="hex-editor">
      {!editingId && state.hexes.some((hex) => !ids.includes(hex.id)) && <section className="existing-section">
        <div className="heading-with-info"><h3>Existing hexes</h3><Info label="Existing hexes">Tap a tile to reuse it. Number and resource selections below filter these suggestions.</Info></div>
        <div className="tile-grid">{suggestions.map(({ hex }) => <HexCard key={hex.id} hex={hex} neighbours={hexNeighbours(neighbourState, hex.id)} blocked={hex.id === state.robberHexId}
          onClick={() => { setIds((ids) => ids.length < 3 && !ids.includes(hex.id) ? [...ids, hex.id] : ids); closeForm(); }} />)}</div>
        {suggestions.length === 0 && <p>No matching existing hexes.</p>}
      </section>}
      <section className="new-section"><div className="heading-with-info"><h3>{editingId ? 'Edit ' + adjacentHexLabel(ids, editingId) : 'Add hex'}</h3>
        {editingId && state.buildings.some((item) => item.id !== building?.id && item.hexIds.includes(editingId)) &&
          <Info label="Shared hex">This hex is shared. Changes apply to all buildings using it when you save the village.</Info>}</div>
        <HexFields number={number} resource={resource} onNumber={setNumber} onResource={(value) => { setResource(value); if (value === 'desert') setNumber(null); }} />
        {desertFull && <div className="heading-with-info"><small role="status">Desert limit reached.</small><Info label="Desert limit">All {desertLimit(state.players.length)} desert hexes are already added. Reuse an existing desert.</Info></div>}
        <div className="actions"><Button disabled={!canSave} onClick={saveHex}>{editingId ? 'Save' : 'Add'}</Button>
          {editingId && <Button secondary onClick={removeHex}>Remove</Button>}<Button secondary onClick={closeForm}>Cancel</Button></div>
      </section>
    </div>}
    <div className="actions"><Button disabled={adding} onClick={() => onSave({ type: 'saveBuilding', id: building?.id ?? null, playerId,
      hexIds: ids, newHexes: created, updatedHexes: Object.values(updates).filter((hex) => ids.includes(hex.id)) })}>{building ? 'Save changes' : 'Add village'}</Button>
      <Button secondary onClick={onClose}>Cancel</Button></div>
  </Dialog>;
}
