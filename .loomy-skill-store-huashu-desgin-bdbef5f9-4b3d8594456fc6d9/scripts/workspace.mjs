import fs from 'node:fs/promises'
import path from 'node:path'

export const within = (root, target) => {
  const relative = path.relative(root, target)
  return relative && relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative)
}

export async function taskPath(root, name, { output } = {}) {
  if (!name || path.isAbsolute(name) || /^[A-Za-z]:/.test(name)) throw new Error('请使用任务目录内的相对路径')
  const target = path.resolve(root, name)
  if (!within(root, target) || await fs.realpath(output ? path.dirname(target) : target) !== (output ? path.dirname(target) : target)) throw new Error('路径须在任务目录内且不能经过符号链接')
  if (output && path.extname(target) !== output) throw new Error(`输出文件必须以 ${output} 结尾`)
  return target
}

export async function readRegular(filename, maxBytes) {
  const stat = await fs.lstat(filename)
  if (!stat.isFile() || stat.size > maxBytes) throw new Error(`不是普通文件或超过大小限制：${path.basename(filename)}`)
  const bytes = await fs.readFile(filename)
  if (bytes.length > maxBytes) throw new Error(`文件超过大小限制：${path.basename(filename)}`)
  return bytes
}
