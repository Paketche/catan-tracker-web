import { useEffect, useRef, type ReactNode } from 'react';
import { PLAYER_COLOURS, type Player } from './game';
import { RESOURCES, ROLL_NUMBERS, type Building, type HexTile, type Resource } from './tracker';

export function Button({ children, onClick, disabled = false, secondary = false }: {
  children: ReactNode; onClick?: () => void; disabled?: boolean; secondary?: boolean;
}) {
  return <button type="button" className={secondary ? 'button secondary' : 'button'} disabled={disabled} onClick={onClick}>{children}</button>;
}

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!; dialog.showModal(); return () => dialog.close();
  }, []);
  return <dialog ref={ref} aria-label={title} onCancel={onClose} onClick={(event) => {
    if (event.target === event.currentTarget) {
      const rect = event.currentTarget.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose();
    }
  }}>
    <div className="dialog-content"><h2>{title}</h2>{children}</div>
  </dialog>;
}

export function Avatar({ player, small = false }: { player: Player; small?: boolean }) {
  const colour = PLAYER_COLOURS.find((colour) => colour.id === player.colour)!;
  return <span role="img" aria-label={colour.name + ' player'} className={'avatar' + (small ? ' small-avatar' : '')}
    style={{ backgroundColor: colour.hex, color: player.colour === 'white' ? '#293d31' : '#fffaf1' }}>
    <i className="avatar-head" /><i className="avatar-body" />
  </span>;
}

export function Neighbours({ neighbours }: { neighbours: { player: Player; buildings: Building[] }[] }) {
  return <div className="neighbours">{neighbours.flatMap(({ player, buildings }) => buildings.map((building) =>
    <Avatar key={building.id} player={player} small />
  ))}</div>;
}

export function HexCard({ hex, neighbours = [], onClick, selected = false, label, blocked = false }: {
  hex: HexTile; neighbours?: { player: Player; buildings: Building[] }[]; onClick?: () => void;
  selected?: boolean; label?: string | null; blocked?: boolean;
}) {
  const resource = RESOURCES.find((resource) => resource.id === hex.resource)!;
  const content = <>
    {label && <span className="hex-label">{label}{blocked ? ' · ROBBER' : ''}</span>}
    <div className="hex-resource"><span className="resource-dot large" style={{ backgroundColor: resource.colour }} />
      <span><strong>{hex.number}</strong> · {resource.name}</span></div>
    <Neighbours neighbours={neighbours} />
  </>;
  const className = 'hex-card' + (selected ? ' selected' : '') + (blocked ? ' blocked' : '');
  return onClick ? <button type="button" aria-pressed={selected} className={className} onClick={onClick}>{content}</button>
    : <div className={className}>{content}</div>;
}

export function AddHexCard({ onClick }: { onClick: () => void }) {
  return <button type="button" aria-label="Add hex" className="hex-card add-hex" onClick={onClick}><span className="plus">+</span><strong>Add hex</strong></button>;
}

export function HexFields({ number, resource, onNumber, onResource }: {
  number: number | null; resource: Resource | null; onNumber: (number: number) => void; onResource: (resource: Resource) => void;
}) {
  return <>
    <span>Production number</span><div className="tile-grid">{ROLL_NUMBERS.map((value) =>
      <button key={value} type="button" aria-label={'Production number ' + value} aria-pressed={number === value}
        className={'number-choice' + (number === value ? ' selected' : '')} onClick={() => onNumber(value)}>{value}</button>
    )}</div>
    <span>Resource</span><div className="tile-grid">{RESOURCES.map((value) =>
      <button key={value.id} type="button" aria-pressed={resource === value.id} className={'resource-choice' + (resource === value.id ? ' selected' : '')}
        onClick={() => onResource(value.id)}><span className="resource-dot" style={{ backgroundColor: value.colour }} /><strong>{value.name}</strong></button>
    )}</div>
  </>;
}
