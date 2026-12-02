// Small client for the evenhub-simulator automation HTTP API (0.9.5).
// POST /api/input {action}, GET /api/console, GET /api/screenshot/glasses.

export const AUTOMATION_URL = process.env.E2E_AUTOMATION_URL ?? 'http://localhost:9898'

export type InputAction = 'click' | 'double_click' | 'up' | 'down'

export interface ConsoleEntry {
  id: number
  level: string
  message: string
  ts: number
}

export async function sendInput(action: InputAction): Promise<void> {
  const res = await fetch(`${AUTOMATION_URL}/api/input`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action }),
  })
  if (!res.ok) throw new Error(`input ${action} failed: HTTP ${res.status}`)
}

export async function readConsole(): Promise<ConsoleEntry[]> {
  const res = await fetch(`${AUTOMATION_URL}/api/console`)
  if (!res.ok) throw new Error(`console read failed: HTTP ${res.status}`)
  const body = (await res.json()) as { entries: ConsoleEntry[] }
  return body.entries
}

export async function screenshotGlasses(): Promise<Uint8Array> {
  const res = await fetch(`${AUTOMATION_URL}/api/screenshot/glasses`)
  if (!res.ok) throw new Error(`screenshot failed: HTTP ${res.status}`)
  return new Uint8Array(await res.arrayBuffer())
}

/** Polls the console until a new entry (id > afterId) matches. */
export async function waitForLog(
  pattern: RegExp,
  afterId = -1,
  timeoutMs = 5000,
): Promise<ConsoleEntry> {
  const deadline = Date.now() + timeoutMs
  for (;;) {
    let lastError: unknown
    try {
      const hit = (await readConsole()).find((e) => e.id > afterId && pattern.test(e.message))
      if (hit) return hit
    } catch (error) {
      lastError = error // simulator not up yet
    }
    if (Date.now() > deadline) {
      throw new Error(`timed out waiting for console log ${pattern}`, { cause: lastError })
    }
    await new Promise((r) => setTimeout(r, 100))
  }
}

export async function lastEntryId(): Promise<number> {
  const entries = await readConsole()
  return entries.length ? entries[entries.length - 1].id : -1
}
