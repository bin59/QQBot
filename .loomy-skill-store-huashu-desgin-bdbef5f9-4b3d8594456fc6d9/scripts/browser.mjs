// Local offline browser launch for Loomy skills.
//
// macOS Loomy wraps the whole harness in /usr/bin/sandbox-exec so Chrome
// cannot initialize its own renderer/GPU sandbox. We first try the safest
// setting (chromiumSandbox: true). Only when that probe fails with a sandbox
// initialization error do we retry with chromiumSandbox: false. Both paths
// always force DNS resolution failure and callers must also use an offline
// context plus route interception.

const OFFLINE_ARGS = Object.freeze([
  '--host-resolver-rules=MAP * ~NOTFOUND',
  '--disable-component-update',
  '--disable-background-networking',
  '--disable-domain-reliability',
  '--disable-sync',
  '--no-first-run',
  '--no-default-browser-check',
])

const SANDBOX_FAILURE = /sandbox initialization failed|Operation not permitted|aperitif|Target page, context or browser (?:has been )?closed|browser has been closed|GPU process|FATAL:/i
const MISSING_BROWSER = /Executable doesn't exist|distribution .* is not found|not found at/i
const ENV_NAMES = ['PATH', 'HOME', 'USERPROFILE', 'SystemRoot', 'WINDIR', 'TMP', 'TEMP', 'TMPDIR', 'LANG', 'LC_ALL']

function launchEnvironment(env = process.env) {
  return Object.fromEntries(ENV_NAMES.filter(name => env[name]).map(name => [name, env[name]]))
}

async function probe(browser) {
  const context = await browser.newContext({ offline: true, javaScriptEnabled: false, serviceWorkers: 'block' })
  try { await context.newPage() } finally { await context.close() }
}

export async function launchOfflineBrowser(chromium, { timeoutMs = 5000, log = console.log, env = process.env } = {}) {
  if (!chromium || typeof chromium.launch !== 'function') throw new Error('技能运行时缺少 playwright-core')
  const failures = [], launchEnv = launchEnvironment(env)
  for (const channel of ['chrome', undefined, 'msedge']) {
    let sandboxFailure = false
    for (const chromiumSandbox of [true, false]) {
      if (!chromiumSandbox && !sandboxFailure) break
      let browser
      try {
        browser = await chromium.launch({ channel, timeout: timeoutMs, chromiumSandbox, env: launchEnv, args: OFFLINE_ARGS })
        try { await probe(browser) } catch (error) {
          await browser.close().catch(() => {})
          throw error
        }
        if (!chromiumSandbox) log('浏览器探测：外层沙箱限制，已使用 chromiumSandbox:false；网络由 MAP * ~NOTFOUND + offline + route 拦截强制封锁。')
        return { browser, chromiumSandbox, channel: channel || 'chromium' }
      } catch (error) {
        await browser?.close().catch(() => {})
        const message = String(error?.message || error)
        const missing = MISSING_BROWSER.test(message)
        const sandbox = SANDBOX_FAILURE.test(message)
        failures.push(`${channel || 'chromium'} sandbox=${chromiumSandbox}：${missing ? '未安装' : sandbox ? '受外层沙箱限制' : '启动失败'}`)
        if (missing) break
        if (chromiumSandbox && sandbox) { sandboxFailure = true; continue }
        break
      }
    }
  }
  throw new Error(`无法启动本地浏览器；请检查浏览器是否已安装、当前执行环境是否允许启动。未下载浏览器。\n${failures.join('\n')}`)
}
