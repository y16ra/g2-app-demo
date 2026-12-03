import {
  waitForEvenAppBridge,
  TextContainerProperty,
  TextContainerUpgrade,
  CreateStartUpPageContainer,
} from '@evenrealities/even_hub_sdk'
import { toGesture } from './input'
import { contentFor, nextCount } from './counter'
import { createCountStore } from './countStore'

const CONTAINER_ID = 1
const CONTAINER_NAME = 'main'

const bridge = await waitForEvenAppBridge()
const store = createCountStore(bridge, localStorage)
let count = await store.restore()

const mainText = new TextContainerProperty({
  xPosition: 0,
  yPosition: 0,
  width: 576,
  height: 288,
  borderWidth: 0,
  borderColor: 5,
  paddingLength: 4,
  containerID: CONTAINER_ID,
  containerName: CONTAINER_NAME,
  content: contentFor(count),
  isEventCapture: 1, // receive click and swipe events on this container
})

const result = await bridge.createStartUpPageContainer(
  new CreateStartUpPageContainer({
    containerTotalNum: 1,
    textObject: [mainText],
  }),
)

if (result !== 0) {
  // 1 = invalid params, 2 = oversize, 3 = out of memory
  throw new Error(`createStartUpPageContainer failed with code ${result}`)
}

// Single event subscription: all OS events arrive through onEvenHubEvent.
bridge.onEvenHubEvent((event) => {
  const gesture = toGesture(event, CONTAINER_ID)
  if (gesture === null) return

  if (gesture === 'double-tap') {
    // Mode 1 shows the system exit-confirmation dialog.
    // It is required on the root page; silent exit (mode 0) is rejected in QA.
    console.log('[g2demo] double-tap exit')
    void bridge.shutDownPageContainer(1)
    return
  }

  const next = nextCount(count, gesture)
  if (next === count) {
    console.log(`[g2demo] count=${count} unchanged after ${gesture}`)
    return
  }

  count = next
  store.save(count)
  renderCount()
  console.log(`[g2demo] count=${count} after ${gesture}`)
})

// The e2e setup waits for this line: the page is drawn and input is handled.
console.log(`[g2demo] ready count=${count}`)

function renderCount(): void {
  void bridge.textContainerUpgrade(new TextContainerUpgrade({
    containerID: CONTAINER_ID,
    containerName: CONTAINER_NAME,
    content: contentFor(count),
  })).catch((error: unknown) => {
    console.warn('[g2demo] text update failed', error)
  })
}
