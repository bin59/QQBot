import fs from 'node:fs/promises'
import path from 'node:path'
import { withRuntime } from './runtime.mjs'
import { launchOfflineBrowser } from './browser.mjs'
import { within } from './workspace.mjs'

const PAGE_PATTERN = /^\d{2}[-_].+\.html$/

async function taskDirectory(root, name) {
  if (!name || path.isAbsolute(name) || /^[A-Za-z]:/.test(name)) throw new Error('请使用任务目录内的相对路径')
  const target = path.resolve(root, name)
  if (!within(root, target) || await fs.realpath(target) !== target) throw new Error('目录须在任务目录内且不能经过符号链接')
  return target
}

async function outputDirectory(root, name) {
  const target = path.resolve(root, name)
  if (!within(root, target)) throw new Error('输出目录须在任务目录内')
  await fs.mkdir(target, { recursive: true })
  const real = await fs.realpath(target)
  if (!within(root, real)) throw new Error('输出目录须在任务目录内且不能经过符号链接')
  return real
}

async function main([slides, output, ...rest], require) {
  if (!slides || !output || rest.length) throw new Error('用法：node screenshot.mjs <幻灯片目录> <截图输出目录>')
  const root = await fs.realpath(process.cwd())
  const directory = await taskDirectory(root, slides), target = await outputDirectory(root, output)
  const files = (await fs.readdir(directory)).filter(file => file.endsWith('.html')).sort()
  if (!files.length || files.length > 40 || files.some(file => !PAGE_PATTERN.test(file))) throw new Error('需要 1–40 张独立 HTML 页，并按 01-标题.html 等名称排列')
  if (files.some((file, i) => i > 0 && file.slice(0, 2) === files[i - 1].slice(0, 2))) throw new Error('页码不能重复')
  const { chromium } = require('playwright-core')
  const { browser } = await launchOfflineBrowser(chromium)
  try {
    for (const file of files) {
      const context = await browser.newContext({
        viewport: { width: 1280, height: 720 },
        offline: true,
        javaScriptEnabled: false,
        serviceWorkers: 'block',
      })
      try {
        await context.route('**/*', route => route.request().url().startsWith('file://') ? route.continue() : route.abort())
        const page = await context.newPage()
        await page.goto('file://' + path.join(directory, file), { timeout: 10000 })
        await page.waitForTimeout(250)
        const image = path.join(target, file.replace(/\.html$/i, '.png'))
        await page.screenshot({ path: image, animations: 'disabled' })
        console.log(`shot ${file}`)
      } finally { await context.close() }
    }
  } finally { await browser.close() }
}

withRuntime(require => main(process.argv.slice(2), require)).catch(error => { console.error(error.message); process.exitCode = 1 })
