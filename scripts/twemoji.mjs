// Downloads the Twemoji SVGs into public/twemoji. Skipped when they are already there.
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const version = '17.0.3'
const out = join(import.meta.dirname, '../public/twemoji')

if (!existsSync(out) || readdirSync(out).length < 3500) {
  const res = await fetch(`https://codeload.github.com/jdecked/twemoji/tar.gz/refs/tags/v${version}`)
  if (!res.ok) throw new Error(`Twemoji download failed: ${res.status}`)
  const tgz = join(tmpdir(), `twemoji-${version}.tgz`)
  writeFileSync(tgz, Buffer.from(await res.arrayBuffer()))
  mkdirSync(out, { recursive: true })
  const tar = process.platform === 'win32' ? join(process.env.SystemRoot, 'System32/tar.exe') : 'tar'
  execFileSync(tar, ['-xzf', tgz, '-C', out, '--strip-components=3', `twemoji-${version}/assets/svg`])
  rmSync(tgz)
}
console.log(`twemoji: ${readdirSync(out).length} files`)
