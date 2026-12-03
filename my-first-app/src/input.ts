import { OsEventTypeList, type EvenHubEvent } from '@evenrealities/even_hub_sdk'

export type Gesture = 'tap' | 'swipe-up' | 'swipe-down' | 'double-tap'

// Turns a raw bridge event into a gesture, or null when it should be ignored.
//
// On the root/start-up page, click/double-click on the full-screen container
// arrive as `sysEvent` (no containerID) rather than `textEvent`. This was
// confirmed on both evenhub-simulator v0.7.1 and real G2 hardware. Swipes
// arrive as `textEvent` with containerID set. OsEventTypeList in SDK 0.0.12
// maps those swipes to SCROLL_TOP_EVENT (1, swipe up) and
// SCROLL_BOTTOM_EVENT (2, swipe down).
export function toGesture(event: EvenHubEvent, containerID: number): Gesture | null {
  const source = event.textEvent ?? event.sysEvent
  if (!source) return null
  if (event.textEvent && event.textEvent.containerID !== containerID) return null

  const eventType: OsEventTypeList | undefined = source.eventType
  // The SDK omits eventType when the numeric value is 0 (CLICK_EVENT).
  if (eventType == null) return 'tap'

  switch (eventType) {
    case OsEventTypeList.CLICK_EVENT:
      return 'tap'
    case OsEventTypeList.SCROLL_TOP_EVENT:
      return 'swipe-up'
    case OsEventTypeList.SCROLL_BOTTOM_EVENT:
      return 'swipe-down'
    case OsEventTypeList.DOUBLE_CLICK_EVENT:
      return 'double-tap'
    case OsEventTypeList.FOREGROUND_ENTER_EVENT:
    case OsEventTypeList.FOREGROUND_EXIT_EVENT:
    case OsEventTypeList.ABNORMAL_EXIT_EVENT:
    case OsEventTypeList.SYSTEM_EXIT_EVENT:
    case OsEventTypeList.IMU_DATA_REPORT:
      return null
    default: {
      const unexpected: never = eventType
      void unexpected
      return null
    }
  }
}
