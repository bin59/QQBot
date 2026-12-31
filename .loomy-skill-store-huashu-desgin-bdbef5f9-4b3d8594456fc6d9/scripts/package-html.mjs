import fs from 'node:fs/promises'
import path from 'node:path'
import zip from '../runtime/zip.cjs'
import { readRegular, taskPath, within } from './workspace.mjs'

const extensions = new Set(['.html', '.css', '.js', '.png', '.jpg', '.jpeg', '.svg', '.webp', '.gif', '.ico'])
const maxBytes = 32 * 1024 * 1024

async function main([directory, filename, ...rest]) {
  if (!directory || !filename || rest.length) throw new Error('用法：node package-html.mjs <网页目录> <新 ZIP 路径>')
  const root = await fs.realpath(process.cwd())
  const source = await taskPath(root, directory), output = await taskPath(root, filename, { output: '.zip' })
  if (within(source, output)) throw new Error('ZIP 请放在网页目录外')
  const files = Object.create(null), seen = new Set()
  let total = 0
  async function collect(directory, prefix = '') {
    for (const name of (await fs.readdir(directory)).sort()) {
      const relative = `${prefix}${name}`, filename = path.join(directory, name)
      if (name.startsWith('.') || /[\\/:*?"<>|\x00-\x1f]/.test(name) || /[. ]$/.test(name) || /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name)) throw new Error(`文件名不适合跨平台解压：${relative}`)
      const key = relative.normalize('NFC').toLowerCase()
      if (seen.has(key) || seen.size >= 400) throw new Error('网页目录文件名冲突或文件过多')
      seen.add(key)
      const stat = await fs.lstat(filename)
      if (stat.isDirectory()) await collect(filename, `${relative}/`)
      else {
        if (!extensions.has(path.extname(name).toLowerCase())) throw new Error(`网页 ZIP 只包含静态资源：${relative}`)
        const bytes = await readRegular(filename, maxBytes - total)
        total += bytes.length
        files[relative] = bytes
      }
    }
  }
  await collect(source)
  if (!files['index.html']?.length) throw new Error('网页目录缺少非空的 index.html')
  await fs.writeFile(output, zip.zipSync(files, { mtime: new Date(2000, 0, 1) }), { flag: 'wx' })
  console.log(`已打包 ${Object.keys(files).length} 个文件：${filename}（仍需解包检查交互）`)
}

main(process.argv.slice(2)).catch(error => { console.error(error.message); process.exitCode = 1 })
