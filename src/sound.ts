let context: AudioContext | null = null;

function unlockAudio() {
  try {
    if (!context || context.state === 'closed') context = new AudioContext();
    if (context.state !== 'running') void context.resume().catch(() => {});
  } catch { /* The timer's visual alert remains available without audio. */ }
}

export function enableTurnChime() {
  document.addEventListener('pointerdown', unlockAudio, true);
  document.addEventListener('click', unlockAudio, true);
  document.addEventListener('keydown', unlockAudio, true);
  return () => {
    document.removeEventListener('pointerdown', unlockAudio, true);
    document.removeEventListener('click', unlockAudio, true);
    document.removeEventListener('keydown', unlockAudio, true);
  };
}

export function playTurnChime() {
  if (!context || context.state !== 'running') return;
  try {
    const audio = context;
    const start = audio.currentTime + 0.02;
    [659.25, 880].forEach((frequency, index) => {
      const at = start + index * 0.18;
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(frequency, at);
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.12, at + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.38);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
      oscillator.start(at);
      oscillator.stop(at + 0.4);
    });
  } catch { /* Audio interruption must not stop the timer or its dialog. */ }
}
