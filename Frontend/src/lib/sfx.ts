let ctx: AudioContext | null = null

function tone(freqs: number[], dur = 0.12, type: OscillatorType = 'sine', gap = 0.09) {
  try {
    ctx ??= new AudioContext()
    const now = ctx.currentTime
    freqs.forEach((f, i) => {
      const osc = ctx!.createOscillator()
      const gain = ctx!.createGain()
      osc.type = type
      osc.frequency.value = f
      const t0 = now + i * gap
      gain.gain.setValueAtTime(0.0001, t0)
      gain.gain.exponentialRampToValueAtTime(0.12, t0 + 0.01)
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
      osc.connect(gain).connect(ctx!.destination)
      osc.start(t0)
      osc.stop(t0 + dur + 0.02)
    })
  } catch {
    // Audio is a nicety; ignore devices that block it.
  }
}

export const sfx = {
  correct: () => tone([660, 880], 0.14, 'triangle'),
  wrong: () => tone([220, 180], 0.18, 'sawtooth', 0.12),
  complete: () => tone([523, 659, 784, 1047], 0.18, 'triangle', 0.1),
  flip: () => tone([440], 0.05, 'sine'),
}
