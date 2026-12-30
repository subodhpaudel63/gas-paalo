/** Short tones made in the browser, so there are no audio files to download. */
export type Cue = 'success' | 'error' | 'info' | 'ready'

// Each note is [pitch in Hz, start in seconds, length in seconds].
const cues: Record<Cue, [number, number, number][]> = {
  success: [[660, 0, .12], [880, .1, .2]],
  error: [[311, 0, .14], [233, .15, .26]],
  info: [[523, 0, .16]],
  ready: [[659, 0, .16], [880, .16, .16], [1319, .32, .45]],
}

let audio: AudioContext | undefined
export const soundOn = () => localStorage.getItem('sound') !== 'off'
export const setSoundOn = (on: boolean) => localStorage.setItem('sound', on ? 'on' : 'off')

export function play(cue: Cue) {
  if (!soundOn() || audio?.state !== 'running') return
  for (const [pitch, start, length] of cues[cue]) {
    const tone = audio.createOscillator(), volume = audio.createGain()
    const from = audio.currentTime + start
    tone.frequency.value = pitch
    // Fade in and out, so the tone does not click.
    volume.gain.setValueAtTime(0, from)
    volume.gain.linearRampToValueAtTime(.16, from + .015)
    volume.gain.exponentialRampToValueAtTime(.001, from + length)
    tone.connect(volume).connect(audio.destination)
    tone.start(from)
    tone.stop(from + length)
  }
}

// Browsers allow sound only after the person has tapped or typed on the page.
const unlock = () => {
  audio ??= new AudioContext()
  if (audio.state === 'suspended') void audio.resume()
}
addEventListener('pointerdown', unlock, true)
addEventListener('keydown', unlock, true)
