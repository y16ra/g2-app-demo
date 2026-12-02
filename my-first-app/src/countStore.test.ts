import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { COUNT_KEY, createCountStore, parseCount, type BrowserStorage, type StorageBridge } from './countStore'

function memoryStorage(initial: Record<string, string> = {}): BrowserStorage & { data: Record<string, string> } {
  const data = { ...initial }
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = v },
  }
}

function fakeBridge(read: () => Promise<string>) {
  const writes: string[] = []
  const bridge: StorageBridge = {
    getLocalStorage: vi.fn(read),
    setLocalStorage: vi.fn(async (_key: string, value: string) => {
      writes.push(value)
      return true
    }),
  }
  return { bridge, writes }
}

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => vi.restoreAllMocks())

describe('restore', () => {
  it('prefers the bridge value and mirrors it to localStorage', async () => {
    const storage = memoryStorage({ [COUNT_KEY]: '2' })
    const { bridge } = fakeBridge(async () => '5')
    const store = createCountStore(bridge, storage)
    expect(await store.restore()).toBe(5)
    expect(storage.data[COUNT_KEY]).toBe('5')
  })

  it('falls back to localStorage when the bridge key is empty, and seeds the bridge', async () => {
    const storage = memoryStorage({ [COUNT_KEY]: '4' })
    const { bridge, writes } = fakeBridge(async () => '')
    const store = createCountStore(bridge, storage)
    expect(await store.restore()).toBe(4)
    await store.idle()
    expect(writes).toEqual(['4'])
  })

  it('starts at 0 when nothing is stored', async () => {
    const { bridge, writes } = fakeBridge(async () => '')
    const store = createCountStore(bridge, memoryStorage())
    expect(await store.restore()).toBe(0)
    await store.idle()
    expect(writes).toEqual([])
  })

  it('uses localStorage and never writes the bridge when the read fails', async () => {
    const storage = memoryStorage({ [COUNT_KEY]: '3' })
    const { bridge, writes } = fakeBridge(async () => { throw new Error('boom') })
    const store = createCountStore(bridge, storage)
    expect(await store.restore()).toBe(3)
    store.save(4)
    await store.idle()
    expect(writes).toEqual([])
    expect(storage.data[COUNT_KEY]).toBe('4')
  })

  it('treats a read timeout as a failure, not an empty key', async () => {
    vi.useFakeTimers()
    try {
      const storage = memoryStorage({ [COUNT_KEY]: '6' })
      const { bridge, writes } = fakeBridge(() => new Promise<string>(() => {}))
      const store = createCountStore(bridge, storage, 100)
      const restored = store.restore()
      await vi.advanceTimersByTimeAsync(100)
      expect(await restored).toBe(6)
      store.save(7)
      await store.idle()
      expect(writes).toEqual([])
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('save', () => {
  it('keeps one write in flight and replaces queued values with the newest', async () => {
    const storage = memoryStorage()
    const writes: string[] = []
    let release: () => void = () => {}
    const bridge: StorageBridge = {
      getLocalStorage: async () => '1',
      setLocalStorage: vi.fn((_k: string, v: string) => {
        writes.push(v)
        return new Promise<boolean>((resolve) => { release = () => resolve(true) })
      }),
    }
    const store = createCountStore(bridge, storage)
    await store.restore()

    store.save(2)
    await Promise.resolve()
    store.save(3)
    store.save(4)
    expect(writes).toEqual(['2'])
    expect(storage.data[COUNT_KEY]).toBe('4')

    release()
    await vi.waitFor(() => expect(writes).toEqual(['2', '4']))
    release()
    await store.idle()
    expect(writes).toEqual(['2', '4'])
  })

  it('keeps going after a failed bridge write', async () => {
    const writes: string[] = []
    const bridge: StorageBridge = {
      getLocalStorage: async () => '0',
      setLocalStorage: vi.fn(async (_k: string, v: string) => {
        writes.push(v)
        if (v === '1') throw new Error('nope')
        return true
      }),
    }
    const store = createCountStore(bridge, memoryStorage())
    await store.restore()
    store.save(1)
    await store.idle()
    store.save(2)
    await store.idle()
    expect(writes).toEqual(['1', '2'])
  })
})

describe('parseCount', () => {
  it('accepts non-negative integers only', () => {
    expect(parseCount('12')).toBe(12)
    expect(parseCount('')).toBeNull()
    expect(parseCount('-1')).toBeNull()
    expect(parseCount('1.5')).toBeNull()
    expect(parseCount('99999999999999999999')).toBeNull()
  })
})
