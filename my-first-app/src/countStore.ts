import type { EvenAppBridge } from '@evenrealities/even_hub_sdk'

// Bridge local storage is the source of truth after a read succeeds.
// A timeout or rejection is not an empty key: resume from localStorage and
// do not write the bridge, so an unread value cannot be overwritten.
// Writes are not timed out. One write is in flight; a newer count replaces
// anything still queued, so a slow write cannot land after a newer one.

export const COUNT_KEY = 'count'
export const BRIDGE_READ_TIMEOUT_MS = 1500

export type StorageBridge = Pick<EvenAppBridge, 'getLocalStorage' | 'setLocalStorage'>
export type BrowserStorage = Pick<Storage, 'getItem' | 'setItem'>

type BridgeRead =
  | { ok: true; count: number | null }
  | { ok: false }

export interface CountStore {
  /** Reads the saved count. Call once, before the first save. */
  restore(): Promise<number>
  save(value: number): void
  /** Resolves when every queued bridge write has finished. */
  idle(): Promise<void>
}

export function createCountStore(
  bridge: StorageBridge,
  storage: BrowserStorage,
  readTimeoutMs = BRIDGE_READ_TIMEOUT_MS,
): CountStore {
  let bridgeReady = false
  let pendingBridgeCount: number | null = null
  let bridgeWrite: Promise<void> = Promise.resolve()

  async function restore(): Promise<number> {
    const bridgeRead = await readBridgeCount()
    if (!bridgeRead.ok) {
      const count = readBrowserCount() ?? 0
      console.log(`[g2demo] bridge read failed; count=${count} from localStorage, bridge left untouched`)
      return count
    }

    bridgeReady = true
    if (bridgeRead.count !== null) {
      writeBrowserCount(bridgeRead.count)
      console.log(`[g2demo] restored count=${bridgeRead.count} from bridge`)
      return bridgeRead.count
    }

    const saved = readBrowserCount()
    if (saved === null) {
      console.log('[g2demo] no stored count; starting at 0')
      return 0
    }

    // The read succeeded and the key was empty, so this does not replace an unread value.
    console.log(`[g2demo] restored count=${saved} from localStorage`)
    save(saved)
    return saved
  }

  function save(value: number): void {
    writeBrowserCount(value)
    if (!bridgeReady) return
    pendingBridgeCount = value
    bridgeWrite = bridgeWrite.then(flushBridgeCount)
  }

  async function flushBridgeCount(): Promise<void> {
    while (pendingBridgeCount !== null) {
      const value = pendingBridgeCount
      pendingBridgeCount = null
      try {
        const ok = await bridge.setLocalStorage(COUNT_KEY, String(value))
        if (ok !== true) console.warn('[g2demo] bridge storage write declined')
      } catch (error) {
        console.warn('[g2demo] bridge storage write failed', error)
      }
    }
  }

  async function readBridgeCount(): Promise<BridgeRead> {
    try {
      const raw = await withTimeout(bridge.getLocalStorage(COUNT_KEY), readTimeoutMs)
      if (typeof raw !== 'string') {
        console.warn('[g2demo] bridge storage read failed', raw)
        return { ok: false }
      }
      return { ok: true, count: parseCount(raw) }
    } catch (error) {
      console.warn('[g2demo] bridge storage read failed', error)
      return { ok: false }
    }
  }

  function readBrowserCount(): number | null {
    try {
      const raw = storage.getItem(COUNT_KEY)
      return raw === null ? null : parseCount(raw)
    } catch (error) {
      console.warn('[g2demo] localStorage read failed', error)
      return null
    }
  }

  function writeBrowserCount(value: number): void {
    try {
      storage.setItem(COUNT_KEY, String(value))
    } catch (error) {
      console.warn('[g2demo] localStorage write failed', error)
    }
  }

  return { restore, save, idle: () => bridgeWrite }
}

export function parseCount(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null
  const value = Number(raw)
  return Number.isSafeInteger(value) ? value : null
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`storage read timed out after ${timeoutMs}ms`)), timeoutMs)
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (error: unknown) => {
        clearTimeout(timer)
        reject(error instanceof Error ? error : new Error(String(error)))
      },
    )
  })
}
