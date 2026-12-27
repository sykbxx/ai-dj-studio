// Interleave the rendered left and right channels as signed 16-bit PCM.
export function encodeWav(buffer: AudioBuffer, delay = 0) {
  const bytes = (buffer.length - delay) * 4
  const view = new DataView(new ArrayBuffer(bytes + 44))
  function word(at: number, text: string) {
    for (let i = 0; i < text.length; i++)
      view.setUint8(at + i, text.charCodeAt(i))
  }
  const u32 = (at: number, n: number) => view.setUint32(at, n, true)
  const u16 = (at: number, n: number) => view.setUint16(at, n, true)
  word(0, 'RIFF')
  u32(4, bytes + 36)
  word(8, 'WAVEfmt ')
  u32(16, 16)
  u16(20, 1)
  u16(22, 2)
  u32(24, buffer.sampleRate)
  u32(28, buffer.sampleRate * 4)
  u16(32, 4)
  u16(34, 16)
  word(36, 'data')
  u32(40, bytes)
  for (let channel = 0; channel < 2; channel++) {
    const samples = buffer.getChannelData(channel).subarray(delay)
    for (let i = 0; i < samples.length; i++) {
      const v = Math.min(1, Math.max(-1, samples[i]))
      view.setInt16(44 + 4 * i + channel * 2, Math.round(v * 32767), true)
    }
  }
  return view.buffer
}
export function downloadWav(buffer: AudioBuffer, title: string, delay: number) {
  const bytes = encodeWav(buffer, delay)
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' }))
  a.download = (title.replace(/[^\w .-]/g, '_').trim() || 'Studio mix') + '.wav'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60000)
}
