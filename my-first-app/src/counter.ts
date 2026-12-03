import type { Gesture } from './input'

export function contentFor(value: number): string {
  return `Hello from G2!\n\nCount: ${value}\nTap or swipe up +1\nSwipe down -1\nDouble-tap to exit`
}

// Tap and swipe up add one. Swipe down undoes one step; the number is a
// tally, so it stops at 0 instead of going negative. Other gestures leave
// the count alone.
export function nextCount(count: number, gesture: Gesture): number {
  switch (gesture) {
    case 'tap':
    case 'swipe-up':
      return count + 1
    case 'swipe-down':
      return Math.max(0, count - 1)
    default:
      return count
  }
}
