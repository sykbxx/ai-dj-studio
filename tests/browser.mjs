import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const server = await preview({
  preview: { host: '127.0.0.1', port: 0, open: false },
})
const base = 'http://127.0.0.1:' + server.httpServer.address().port
let browser
try {
  browser = await chromium.launch({
    channel: process.env.CHROME_CHANNEL || 'chrome',
    headless: true,
  })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(4000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.route('**/*', (r) => {
    if (new URL(r.request().url()).origin !== base) {
      errors.push(r.request().url())
      return r.abort()
    }
    return r.continue()
  })
  const click = (name) =>
    page.getByRole('button', { name, exact: true }).click()
  const cmd = async (text) => {
    await page.getByLabel('Instruction', { exact: true }).fill(text)
    await click('Plan edit')
  }
  const screenshot = (name) =>
    page.screenshot({ path: 'docs/' + name + '.png', fullPage: true })
  await page.goto(base + '/ai-dj-studio/')
  await page.waitForSelector('canvas')
  assert.equal(await page.locator('canvas').count(), 2)
  await screenshot('studio')
  await click('Play mix')
  await page.waitForFunction(
    () =>
      document.querySelector('output').innerText.startsWith('00:00.') &&
      parseFloat(document.querySelector('output').innerText.slice(3)) > 0.15,
  )
  const peak = (id) =>
    page
      .getByRole('meter', { name: id + ' peak' })
      .getAttribute('aria-valuenow')
      .then(Number)
  assert.ok((await peak('A')) > -60)
  assert.equal(await peak('B'), -60)
  assert.ok((await peak('Master')) > -60)
  await click('Pause')
  assert.equal(await peak('Master'), -60)
  await click('Solo B')
  await page.waitForFunction(
    () =>
      Number(
        document
          .querySelector('[aria-label="B peak"]')
          .getAttribute('aria-valuenow'),
      ) > -60,
  )
  assert.equal(await peak('A'), -60)
  await click('Pause')
  await page.getByLabel('Exact position').fill('5')
  await page.getByLabel('Exact position').press('Enter')
  await click('Play mix')
  await page.waitForFunction(() =>
    [...document.querySelectorAll('[role=meter]')].every(
      (el) => Number(el.getAttribute('aria-valuenow')) > -60,
    ),
  )
  await screenshot('meters')
  await click('Pause')
  await click('Rewind')
  await click('Guided demo')
  await click('Plan edit')
  await screenshot('guided')
  await click('Preview')
  await page.waitForFunction(() =>
    document.querySelector('output').innerText.startsWith('00:11'),
  )
  await click('Stop preview')
  await click('Apply')
  await click('Close')
  await page.getByLabel('Select B at 12').waitFor()
  await cmd('Set B volume to 45%, Set A bass to 3 dB')
  await click('Apply')
  assert.equal(await page.getByLabel('Bass', { exact: true }).inputValue(), '3')
  await click('Deck B')
  assert.equal(
    await page.getByLabel('Volume', { exact: true }).inputValue(),
    '45',
  )
  await click('Deck A')
  await click('Undo')
  assert.equal(await page.getByLabel('Bass', { exact: true }).inputValue(), '0')
  await click('Redo')
  const seek = page.getByLabel('Seek', { exact: true })
  await seek.click({ position: { x: 120, y: 8 } })
  await click('Split A')
  assert.equal(await page.locator('canvas').count(), 3)
  await click('Undo')
  const edge = await page.locator('.A .block [data-edge=right]').boundingBox()
  await page.mouse.move(edge.x + 5, edge.y + 15)
  await page.mouse.down()
  await page.mouse.move(edge.x - 60, edge.y + 15, { steps: 5 })
  await page.mouse.up()
  assert.ok(
    Number(await page.getByLabel('Trim out', { exact: true }).inputValue()) <
      16,
  )
  await click('Undo')
  const download = page.waitForEvent('download')
  await click('Export WAV')
  const file = await (await download).path()
  const wav = await readFile(file)
  assert.equal(wav.length, 28 * 44100 * 4 + 44)
  assert.equal(wav.toString('ascii', 0, 4), 'RIFF')
  assert.equal(wav.readUInt16LE(22), 2)
  assert.equal(wav.readUInt32LE(24), 44100)
  assert.equal(wav.readUInt16LE(34), 16)
  assert.equal(wav.readUInt32LE(40), wav.length - 44)
  let max = 0
  for (let i = 44; i < wav.length; i += 2)
    max = Math.max(max, Math.abs(wav.readInt16LE(i)))
  assert.ok(max > 1000 && max < 32767)
  console.log('WAV bytes', wav.length, 'sample peak', max, '/32767')
  for (const second of [1, 13, 22])
    assert.ok(
      wav
        .subarray(44 + second * 176400, 44 + (second + 1) * 176400)
        .some((b) => b !== 0),
    )
  await page
    .getByLabel('Load A', { exact: true })
    .setInputFiles({ name: 'test.wav', mimeType: 'audio/wav', buffer: wav })
  await page.getByText('test.wav').waitFor()
  page.once('dialog', (d) => d.accept())
  await click('Reset')
  await page.getByText('Indigo Tide', { exact: true }).waitFor()
  await page.getByText('About the Technology').click()
  page.once('dialog', (d) => d.accept())
  await click('Load test signals')
  await page.getByText('Deep Pulse').waitFor()
  page.once('dialog', (d) => d.accept())
  await click('Load demo tracks')
  await page.getByText('Glass Orbit', { exact: true }).waitFor()
  await page.getByText('About the Technology').click()
  // Right-only 80 Hz overload verifies the stereo tap before compression.
  const tone = Buffer.from(wav)
  for (let n = 44; n < tone.length; n += 4) {
    tone.writeInt16LE(0, n)
    tone.writeInt16LE(
      Math.round(32000 * Math.sin((2 * Math.PI * 80 * (n - 44)) / 176400)),
      n + 2,
    )
  }
  await page.getByLabel('Load A', { exact: true }).setInputFiles({
    name: 'overload.wav',
    mimeType: 'audio/wav',
    buffer: tone,
  })
  await page.getByText('overload.wav').waitFor()
  await cmd('Set A bass to 12 dB, Set A volume to 100%')
  await click('Apply')
  await click('Solo A')
  await page.locator('.meter.A .over').waitFor()
  await click('Pause')
  page.once('dialog', (d) => d.accept())
  await click('Reset')
  await page.getByText('Indigo Tide', { exact: true }).waitFor()
  await cmd('Set A bass to 5%')
  await page.getByRole('status').filter({ hasText: 'Check the deck' }).waitFor()
  await click('Dismiss')
  await page.getByLabel('Exact position').fill('5.25')
  await page.getByLabel('Exact position').press('Enter')
  await page.getByText('00:05.25', { exact: false }).first().waitFor()
  await click('Rewind')
  await page.reload()
  await page.waitForSelector('canvas')
  await page.setViewportSize({ width: 390, height: 844 })
  await screenshot('mobile')
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  )
  assert.deepEqual(errors, [])
  console.log(
    'PASS',
    browser.version(),
    'playback, preview, apply, deck values, undo/redo, split, trim, 28s non-silent stereo WAV, import, reset, mobile width, no external requests',
  )
} finally {
  await browser?.close()
  await server.close()
}
