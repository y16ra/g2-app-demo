import { describe, expect, it } from 'vitest'
import { contentFor, nextCount } from './counter'

describe('nextCount', () => {
  it('adds one on tap and swipe up', () => {
    expect(nextCount(3, 'tap')).toBe(4)
    expect(nextCount(3, 'swipe-up')).toBe(4)
  })

  it('subtracts one on swipe down and stops at 0', () => {
    expect(nextCount(3, 'swipe-down')).toBe(2)
    expect(nextCount(0, 'swipe-down')).toBe(0)
  })

  it('leaves the count alone on double-tap', () => {
    expect(nextCount(3, 'double-tap')).toBe(3)
  })
})

describe('contentFor', () => {
  it('shows the count', () => {
    expect(contentFor(7)).toContain('Count: 7')
  })
})
