import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import zip from '../runtime/zip.cjs'

export async function withRuntime(run) {
  const archive = await fs.readFile(new URL('../runtime/dependencies.zip', import.meta.url))
  let total = 0, count = 0
  const files = zip.unzipSync(archive, { filter: ({ name, originalSize }) => {
    if (++count > 1500 || (total += originalSize) > 32 * 1024 * 1024 || !name.startsWith('node_modules/') || /[\\:\x00-\x1f]/.test(name) || name.split('/').some(part => !part || part === '.' || part === '..')) throw new Error('技能依赖包无效，请重新导入技能 ZIP')
    return true
  } })
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'loomy-huashu-'))
  try {
    for (const [name, bytes] of Object.entries(files)) {
      const target = path.join(directory, name)
      await fs.mkdir(path.dirname(target), { recursive: true })
      await fs.writeFile(target, bytes, { flag: 'wx' })
    }
    return await run(createRequire(path.join(directory, 'package.json')))
  } finally { await fs.rm(directory, { recursive: true, force: true }) }
}
