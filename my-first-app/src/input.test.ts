import { describe, expect, it } from 'vitest'
import { OsEventTypeList, type EvenHubEvent } from '@evenrealities/even_hub_sdk'
import { toGesture } from './input'

const text = (eventType: OsEventTypeList | undefined, containerID = 1) =>
  ({ textEvent: { containerID, eventType } }) as unknown as EvenHubEvent
const sys = (eventType: OsEventTypeList | undefined) =>
  ({ sysEvent: { eventType } }) as unknown as EvenHubEvent

describe('toGesture', () => {
  it('treats a sysEvent with no eventType as a tap (simulator and hardware click shape)', () => {
    expect(toGesture(sys(undefined), 1)).toBe('tap')
  })

  it('maps an explicit CLICK_EVENT to a tap', () => {
    expect(toGesture(sys(OsEventTypeList.CLICK_EVENT), 1)).toBe('tap')
    expect(toGesture(text(OsEventTypeList.CLICK_EVENT), 1)).toBe('tap')
  })

  it('maps swipes on the text container', () => {
    expect(toGesture(text(OsEventTypeList.SCROLL_TOP_EVENT), 1)).toBe('swipe-up')
    expect(toGesture(text(OsEventTypeList.SCROLL_BOTTOM_EVENT), 1)).toBe('swipe-down')
  })

  it('maps a double click to double-tap', () => {
    expect(toGesture(sys(OsEventTypeList.DOUBLE_CLICK_EVENT), 1)).toBe('double-tap')
  })

  it('ignores text events from another container', () => {
    expect(toGesture(text(OsEventTypeList.SCROLL_TOP_EVENT, 2), 1)).toBeNull()
  })

  it('ignores lifecycle and IMU events', () => {
    for (const t of [
      OsEventTypeList.FOREGROUND_ENTER_EVENT,
      OsEventTypeList.FOREGROUND_EXIT_EVENT,
      OsEventTypeList.ABNORMAL_EXIT_EVENT,
      OsEventTypeList.SYSTEM_EXIT_EVENT,
      OsEventTypeList.IMU_DATA_REPORT,
    ]) {
      expect(toGesture(sys(t), 1)).toBeNull()
    }
  })

  it('ignores events with no text or sys payload', () => {
    expect(toGesture({} as EvenHubEvent, 1)).toBeNull()
    expect(toGesture({ listEvent: {} } as unknown as EvenHubEvent, 1)).toBeNull()
  })
})
