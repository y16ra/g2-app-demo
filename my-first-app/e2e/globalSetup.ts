// Starts the Vite dev server and evenhub-simulator (with the automation API)
// for the e2e run, then stops them. Set E2E_AUTOMATION_URL to reuse a
// simulator you already started yourself; nothing is launched then.
import { spawn, type ChildProcess } from 'node:child_process'
import { createRequire } from 'node:module'
import { AUTOMATION_URL, waitForLog } from './simulator'

const VITE_PORT = 5173
const AUTOMATION_PORT = new URL(AUTOMATION_URL).port || '9898'

const children: ChildProcess[] = []

function start(cmd: string, args: string[], name: string): ChildProcess {
  const child = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], detached: true })
  let output = ''
  child.stdout?.on('data', (d) => { output += d })
  child.stderr?.on('data', (d) => { output += d })
  child.on('exit', (code) => {
    if (code) console.error(`[e2e] ${name} exited with ${code}\n${output.slice(-2000)}`)
  })
  children.push(child)
  return child
}

function simulatorBinary(): string {
  const require = createRequire(import.meta.url)
  const bin = process.platform === 'win32' ? 'evenhub-simulator.exe' : 'evenhub-simulator'
  return require.resolve(`@evenrealities/sim-${process.platform}-${process.arch}/bin/${bin}`)
}

async function waitForHttp(url: string, timeoutMs: number): Promise<void> {
  const deadline = Date.now() + timeoutMs
  for (;;) {
    try {
      const res = await fetch(url)
      if (res.ok) return
    } catch { /* not up yet */ }
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${url}`)
    await new Promise((r) => setTimeout(r, 200))
  }
}

export async function setup(): Promise<void> {
  if (process.env.E2E_AUTOMATION_URL) return

  start('npx', ['vite', '--port', String(VITE_PORT), '--strictPort'], 'vite')
  await waitForHttp(`http://localhost:${VITE_PORT}`, 30_000)

  const simArgs = [`http://localhost:${VITE_PORT}`, '--automation-port', AUTOMATION_PORT]
  // Headless Linux (CI, cloud containers) has no display, so wrap it in Xvfb.
  if (process.platform === 'linux' && !process.env.DISPLAY) {
    start('xvfb-run', ['-a', simulatorBinary(), ...simArgs], 'simulator')
  } else {
    start(simulatorBinary(), simArgs, 'simulator')
  }

  // main.ts logs this after the page is drawn and onEvenHubEvent is subscribed,
  // so inputs sent from here on reach the handler.
  await waitForLog(/\[g2demo\] ready /, -1, 60_000)
}

export async function teardown(): Promise<void> {
  for (const child of children.reverse()) {
    if (child.pid === undefined) continue
    try { process.kill(-child.pid, 'SIGTERM') } catch { /* already gone */ }
  }
}
