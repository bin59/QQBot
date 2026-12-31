import fs from 'node:fs/promises'
import path from 'node:path'
import zip from '../runtime/zip.cjs'
import html2pptx from './html2pptx.cjs'
import { readRegular, taskPath, within } from './workspace.mjs'
import { withRuntime } from './runtime.mjs'
import { launchOfflineBrowser } from './browser.mjs'

const origin = 'http://loomy-huashu.invalid'
const media = new Map([['.png', 'image/png'], ['.jpg', 'image/jpeg'], ['.jpeg', 'image/jpeg']])
const pageMime = new Map([...media, ['.html', 'text/html; charset=utf-8'], ['.css', 'text/css; charset=utf-8']])
const textKey = text => text.replace(/\s+/gu, '')
const xmlEntities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
const nativeText = bytes => textKey([...zip.strFromU8(bytes).matchAll(/<a:t(?:\s[^>]*)?>([^<]*)<\/a:t>/g)]
  .map(([, text]) => text.replace(/&(amp|lt|gt|quot|apos);/g, (_, name) => xmlEntities[name])).join(''))

async function resolveResource(directory, address) {
  const url = new URL(address), target = path.resolve(directory, `.${decodeURIComponent(url.pathname)}`)
  if (url.origin !== origin || !within(directory, target) || await fs.realpath(target) !== target) throw new Error('只允许幻灯片目录内的本地资源')
  return target
}

async function render(browser, directory, filename, extract) {
  const context = await browser.newContext({ javaScriptEnabled: false, offline: true, serviceWorkers: 'block', viewport: { width: 1280, height: 720 } })
  const rejected = new Set()
  try {
    await context.route('**/*', async route => {
      const request = route.request(), address = request.url()
      try {
        const target = await resolveResource(directory, address), extension = path.extname(target).toLowerCase()
        const type = request.resourceType()
        if (!(type === 'document' && target === filename || type === 'stylesheet' && extension === '.css' || type === 'image' && media.has(extension))) throw new Error('不支持该资源类型')
        const body = await readRegular(target, type === 'image' ? 16 * 1024 * 1024 : 1024 * 1024)
        await route.fulfill({ body, contentType: pageMime.get(extension), headers: {
          'content-security-policy': "default-src 'none'; style-src 'self' 'unsafe-inline'; img-src 'self'; base-uri 'none'; form-action 'none'",
        } })
      } catch {
        // Do not print an attempted external URL, which may contain input data.
        rejected.add(request.resourceType())
        await route.abort()
      }
    })
    const page = await context.newPage()
    await page.goto(`${origin}/${encodeURIComponent(path.basename(filename))}`, { timeout: 8000 })
    const source = await page.evaluate(() => {
      const tags = /^(DIV|P|H[1-6]|SPAN|B|STRONG|I|EM|U|BR|IMG)$/
      const unsupported = [...document.body.querySelectorAll('*')].find(el => !tags.test(el.tagName) || el.hasAttribute('data-pptx-merge') || el.classList.value.includes('placeholder'))
      const invalidImage = [...document.images].some(img => !img.complete || !img.naturalWidth || img.srcset)
      const invalidStyles = [...document.querySelectorAll('link[rel~="stylesheet"]')].some(link => !link.sheet)
      return { text: document.body.innerText, unsupported: unsupported?.tagName, invalidImage, invalidStyles, pictures: document.images.length }
    })
    if (rejected.size || source.invalidStyles) throw new Error('存在缺失、越界或不支持的本地资源（包括外链）')
    if (source.unsupported) throw new Error(`不支持的幻灯片元素：<${source.unsupported.toLowerCase()}>`)
    if (source.invalidImage) throw new Error('图片未能作为本地 PNG/JPEG 加载')
    const extraction = await page.evaluate(extract)
    if (extraction.errors.length) return extraction // Keep upstream diagnostics for invalid layouts.
    if (extraction.background?.type === 'image') throw new Error('背景请用纯色，图片放在 img 标签里')
    const extractedText = extraction.elements.map(({ text }) => Array.isArray(text) ? text.map(run => run.text).join('') : text || '').join('')
    if (!textKey(extractedText) || textKey(source.text) !== textKey(extractedText)) throw new Error('页面没有可编辑文字，或有文字无法转换')
    const images = extraction.elements.filter(element => element.type === 'image')
    if (images.length !== source.pictures) throw new Error('有图片没有转换')
    for (const image of images) image.src = await resolveResource(directory, image.src)
    return { ...extraction, expectedText: textKey(source.text) }
  } finally { await context.close() }
}

async function main([slides, filename, ...rest], require) {
  if (!slides || !filename || rest.length) throw new Error('用法：node export-pptx.mjs <幻灯片目录> <新 PPTX 路径>')
  const root = await fs.realpath(process.cwd())
  const directory = await taskPath(root, slides), output = await taskPath(root, filename, { output: '.pptx' })
  const files = (await fs.readdir(directory)).filter(file => file.endsWith('.html')).sort()
  if (!files.length || files.length > 40 || files.some(file => !/^\d{2}[-_].+\.html$/.test(file))) throw new Error('需要 1–40 张独立 HTML 页，并按 01-标题.html 等名称排列')
  if (files.some((file, i) => i > 0 && file.slice(0, 2) === files[i - 1].slice(0, 2))) throw new Error('页码不能重复')
  const { chromium } = require('playwright-core'), PptxGenJS = require('pptxgenjs')
  const { browser } = await launchOfflineBrowser(chromium), deck = new PptxGenJS()
  deck.layout = 'LAYOUT_WIDE'
  const expected = []
  try {
    for (const [i, file] of files.entries()) {
      try {
        const { expectedText } = await html2pptx(path.join(directory, file), deck, { render: (filename, extract) => render(browser, directory, filename, extract) })
        expected.push(expectedText)
        console.log(`通过：${file}`)
      } catch (error) { throw new Error(`第 ${i + 1} 页 ${file} 转换失败，未发布 PPTX：${error.message}`) }
    }
  } finally { await browser.close() }

  const bytes = await deck.write({ outputType: 'nodebuffer' })
  const xml = zip.unzipSync(bytes, { filter: file => /^ppt\/slides\/slide\d+\.xml$/.test(file.name) })
  if (Object.keys(xml).length !== files.length || expected.some((text, i) => !text || text !== nativeText(xml[`ppt/slides/slide${i + 1}.xml`] || new Uint8Array()))) {
    throw new Error('PPTX 中的页数或原生文字校验未通过，未发布文件')
  }
  await fs.writeFile(output, bytes, { flag: 'wx' })
  console.log(`已通过 ${files.length}/${files.length} 页校验：${filename}`)
}

withRuntime(require => main(process.argv.slice(2), require)).catch(error => { console.error(error.message); process.exitCode = 1 })
