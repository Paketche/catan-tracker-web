import { useEffect, useRef, useState } from 'react';
import { remainingTurnSeconds } from './timer';
import { playTurnChime } from './sound';
import { Button, Dialog } from './ui';

export function TurnTimer({ deadline, acknowledged, pausedRemainingMs, playerName, dialogOpen, onNext, onAcknowledge, onToggle }: {
  deadline: number; acknowledged: boolean; pausedRemainingMs?: number; playerName: string; dialogOpen: boolean; onNext: () => void; onAcknowledge: () => void; onToggle: () => void;
}) {
  const [now, setNow] = useState(Date.now);
  const chimePlayed = useRef(deadline <= now);
  const paused = pausedRemainingMs !== undefined;
  const remaining = paused ? Math.ceil(pausedRemainingMs / 1000) : remainingTurnSeconds(deadline, now);
  const expired = remaining === 0;
  useEffect(() => {
    if (expired && !acknowledged && !chimePlayed.current) {
      chimePlayed.current = true;
      playTurnChime();
    }
  }, [expired, acknowledged]);
  useEffect(() => {
    if (paused) return;
    const interval = window.setInterval(update, 250);
    function update() {
      const now = Date.now();
      setNow(now);
      if (now >= deadline) window.clearInterval(interval);
    }
    document.addEventListener('visibilitychange', update);
    return () => { window.clearInterval(interval); document.removeEventListener('visibilitychange', update); };
  }, [deadline, paused]);
  const time = Math.floor(remaining / 60) + ':' + String(remaining % 60).padStart(2, '0');
  return <>
    <button type="button" className={'turn-timer' + (expired ? ' expired' : '')} onClick={onToggle} disabled={expired} aria-pressed={paused}
      aria-label={expired ? 'Turn time expired' : paused ? 'Resume turn timer' : 'Pause turn timer'} title={expired ? 'Turn time expired' : paused ? 'Resume turn timer' : 'Pause turn timer'}>
      <span className="turn-timer-label">{paused ? 'Paused' : 'Turn time'}</span>
      <span className="turn-timer-display">
        {!expired && <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={paused ? 'M8 5v14l11-7Z' : 'M6 5h4v14H6Zm8 0h4v14h-4Z'} /></svg>}
        <strong role="timer" aria-label="Time remaining in turn">{time}</strong>
      </span>
    </button>
    {expired && !acknowledged && !dialogOpen && <Dialog title="Turn finished" help="Start the next turn, or choose OK to close this alert and finish up." onClose={onAcknowledge}>
      <p>{playerName}’s turn time has finished.</p>
      <div className="actions turn-timer-actions"><Button onClick={onNext}>Next turn</Button><Button secondary onClick={onAcknowledge}>OK</Button></div>
    </Dialog>}
  </>;
}
