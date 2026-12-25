import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { PLAYER_COLOURS, type Player } from './game';
import { HEX_RESOURCES, ROLL_NUMBERS, type Building, type HexTile, type HexResource } from './tracker';

export function Button({ children, onClick, disabled = false, secondary = false }: {
  children: ReactNode; onClick?: () => void; disabled?: boolean; secondary?: boolean;
}) {
  return <button type="button" className={secondary ? 'button secondary' : 'button'} disabled={disabled} onClick={onClick}>{children}</button>;
}

export function Info({ label, children }: { label: string; children: ReactNode }) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  function position() {
    const button = trigger.current;
    const content = popup.current;
    if (!button || !content) return;
    const anchor = button.getBoundingClientRect();
    const box = content.getBoundingClientRect();
    const left = Math.max(12, Math.min(anchor.right - box.width, window.innerWidth - box.width - 12));
    const below = anchor.bottom + 8;
    const top = below + box.height <= window.innerHeight - 12 ? below : Math.max(12, anchor.top - box.height - 8);
    content.style.left = left + 'px'; content.style.top = top + 'px';
  }
  useEffect(() => {
    if (!open) return;
    window.addEventListener('resize', position);
    document.addEventListener('scroll', position, true);
    return () => { window.removeEventListener('resize', position); document.removeEventListener('scroll', position, true); };
  }, [open]);
  return <>
    <button ref={trigger} type="button" className="info-button" aria-label={'About ' + label} aria-haspopup="dialog" aria-expanded={open} aria-controls={id} popoverTarget={id}><span aria-hidden="true">i</span></button>
    <div ref={popup} id={id} popover="auto" className="info-popover" role="dialog" aria-label={label + ' help'} onToggle={(event) => {
      const opened = event.newState === 'open'; setOpen(opened); if (opened) position();
    }}>
      <div className="info-popover-heading"><h3>{label}</h3><button type="button" className="info-close" aria-label={'Close ' + label + ' help'} popoverTarget={id} popoverTargetAction="hide">×</button></div>
      <div className="info-content">{children}</div>
    </div>
  </>;
}

export function Dialog({ title, onClose, children, help }: { title: string; onClose: () => void; children: ReactNode; help?: ReactNode }) {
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
    <div className="dialog-content"><div className="heading-with-info"><h2>{title}</h2>{help && <Info label={title}>{help}</Info>}</div>{children}</div>
  </dialog>;
}

export function Avatar({ player, small = false }: { player: Player; small?: boolean }) {
  const colour = PLAYER_COLOURS.find((colour) => colour.id === player.colour)!;
  return <span role="img" aria-label={colour.name + ' player'} className={'avatar' + (small ? ' small-avatar' : '')}
    style={{ backgroundColor: colour.hex, color: player.colour === 'white' ? '#293d31' : '#fffaf1' }}>
    <i className="avatar-head" /><i className="avatar-body" />
  </span>;
}

export function BuildingIcon({ kind, player }: { kind: Building['kind']; player: Player }) {
  const colour = PLAYER_COLOURS.find((colour) => colour.id === player.colour)!;
  const city = kind === 'city';
  return <svg className="building-piece" viewBox="0 0 32 32" role="img" aria-label={city ? 'City' : 'Village'}
    style={{ color: colour.hex }} fill="currentColor" stroke="var(--text)" strokeWidth="1.25" strokeLinejoin="round">
    <path d={city ? 'M3 29V9l7-6 7 6v11h12v9Z' : 'M6 29V11L16 3l10 8v18Z'} />
    <path d={city ? 'M10 3v26H3V9Z' : 'M16 3v26H6V11Z'} fill="#000" opacity=".12" stroke="none" />
  </svg>;
}

export function RobberIcon() {
  return <svg className="robber-icon" viewBox="0 0 40 64" role="img" aria-label="Robber piece">
    <ellipse cx="20" cy="58" rx="17" ry="5" fill="#3e4942" />
    <path d="M8 51h24l4 7c0 5-32 5-32 0z" fill="#657069" />
    <path d="M13 20c-5 7-8 17-6 27 1 9 25 9 26 0 2-10-1-20-6-27z" fill="#56625a" />
    <ellipse cx="20" cy="12" rx="10" ry="11" fill="#657069" />
    <path d="M15 5c-3 2-4 5-4 8" fill="none" stroke="#939d95" strokeWidth="2" strokeLinecap="round" />
  </svg>;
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
  const resource = HEX_RESOURCES.find((resource) => resource.id === hex.resource)!;
  const content = <>
    {label && <span className="hex-label">{label}</span>}
    <div className="hex-resource">{(hex.resource !== 'desert' || blocked) && <span className="hex-number-row">
      {hex.resource !== 'desert' && <strong className="hex-number">{hex.number}</strong>}{blocked && <RobberIcon />}
    </span>}
      <span className="hex-resource-type"><span className="resource-dot large" style={{ backgroundColor: resource.colour }} />{resource.name}</span></div>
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
  number: number | null; resource: HexResource | null; onNumber: (number: number) => void; onResource: (resource: HexResource) => void;
}) {
  if (resource === 'desert') return <div className="heading-with-info"><strong>Desert</strong><Info label="Desert">Deserts are added automatically for the player count and cannot be changed. They have no production number and produce no resources.</Info></div>;
  return <>
    <span>Production number</span><div className="tile-grid">{ROLL_NUMBERS.map((value) =>
      <button key={value} type="button" aria-label={'Production number ' + value} aria-pressed={number === value}
        className={'number-choice' + (number === value ? ' selected' : '')} onClick={() => onNumber(value)}>{value}</button>
    )}</div>
    <span>Hex type</span><div className="tile-grid">{HEX_RESOURCES.filter((value) => value.id !== 'desert').map((value) =>
      <button key={value.id} type="button" aria-pressed={resource === value.id} className={'resource-choice' + (resource === value.id ? ' selected' : '')}
        onClick={() => onResource(value.id)}><span className="resource-dot" style={{ backgroundColor: value.colour }} /><strong>{value.name}</strong></button>
    )}</div>
  </>;
}
