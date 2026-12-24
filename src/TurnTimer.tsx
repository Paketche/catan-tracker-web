import { useEffect, useState } from 'react';
import { remainingTurnSeconds } from './timer';
import { Button, Dialog } from './ui';

export function TurnTimer({ deadline, acknowledged, playerName, dialogOpen, onNext, onAcknowledge }: {
  deadline: number; acknowledged: boolean; playerName: string; dialogOpen: boolean; onNext: () => void; onAcknowledge: () => void;
}) {
  const [now, setNow] = useState(Date.now);
  const remaining = remainingTurnSeconds(deadline, now);
  const expired = remaining === 0;
  useEffect(() => {
    const interval = window.setInterval(update, 250);
    function update() {
      const now = Date.now();
      setNow(now);
      if (now >= deadline) window.clearInterval(interval);
    }
    document.addEventListener('visibilitychange', update);
    return () => { window.clearInterval(interval); document.removeEventListener('visibilitychange', update); };
  }, [deadline]);
  const time = Math.floor(remaining / 60) + ':' + String(remaining % 60).padStart(2, '0');
  return <>
    <div className={'turn-timer' + (expired ? ' expired' : '')}><span>Turn time</span>
      <strong role="timer" aria-label="Time remaining in turn">{time}</strong>
    </div>
    {expired && !acknowledged && !dialogOpen && <Dialog title="Turn finished" onClose={onAcknowledge}>
      <p>{playerName}’s turn time has finished. Start the next turn, or close this alert to finish up.</p>
      <div className="actions turn-timer-actions"><Button onClick={onNext}>Next turn</Button><Button secondary onClick={onAcknowledge}>OK</Button></div>
    </Dialog>}
  </>;
}
