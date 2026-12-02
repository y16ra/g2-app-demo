import { mkdirSync, writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { lastEntryId, readConsole, screenshotGlasses, sendInput, waitForLog, type InputAction } from './simulator'

// The simulator keeps the stored count for its process lifetime, so tests
// read the current count from the app's log instead of assuming 0.
async function currentCount(): Promise<number> {
  const entries = await readConsole()
  for (let i = entries.length - 1; i >= 0; i--) {
    const m = /\[g2demo\] .*count=(\d+)/.exec(entries[i].message)
    if (m) return Number(m[1])
    if (/\[g2demo\] no stored count/.test(entries[i].message)) return 0
  }
  throw new Error('app has not logged a count yet')
}

async function press(action: InputAction): Promise<string> {
  const after = await lastEntryId()
  await sendInput(action)
  const entry = await waitForLog(/\[g2demo\] count=/, after)
  return entry.message
}

describe('counter on the simulator', () => {
  it('tap adds one', async () => {
    const start = await currentCount()
    expect(await press('click')).toBe(`[g2demo] count=${start + 1} after tap`)
  })

  it('swipe up adds one and swipe down subtracts one', async () => {
    const start = await currentCount()
    expect(await press('up')).toBe(`[g2demo] count=${start + 1} after swipe-up`)
    expect(await press('down')).toBe(`[g2demo] count=${start} after swipe-down`)
  })

  it('swipe down stops at 0', async () => {
    let count = await currentCount()
    while (count > 0) {
      await press('down')
      count = await currentCount()
    }
    expect(await press('down')).toBe('[g2demo] count=0 unchanged after swipe-down')
  })

  it('renders the count on the glasses display', async () => {
    await press('click')
    const png = await screenshotGlasses()
    // PNG signature; the image is kept for a person to look at.
    expect(Array.from(png.slice(0, 4))).toEqual([0x89, 0x50, 0x4e, 0x47])
    mkdirSync('e2e/output', { recursive: true })
    writeFileSync('e2e/output/counter.png', png)
  })
})
