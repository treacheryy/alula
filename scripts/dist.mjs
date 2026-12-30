// tauri build, without the paths of this computer in the exe. Rust puts them in panic messages.
// With the signing key in ~/.tauri it also makes the two files the updater needs next to the setup.
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')
const paths = { [process.env.CARGO_HOME ?? join(homedir(), '.cargo')]: 'cargo', [root]: 'alula' }
const flags = Object.entries(paths).map(([from, to]) => `--remap-path-prefix=${from}=${to}`)
const env = { ...process.env, CARGO_ENCODED_RUSTFLAGS: flags.join('\x1f') }
const args = process.argv.slice(2)

const key = join(homedir(), '.tauri/alula-updater.key')
const signed = existsSync(key)
if (signed) {
  Object.assign(env, { TAURI_SIGNING_PRIVATE_KEY: key, TAURI_SIGNING_PRIVATE_KEY_PASSWORD: '' })
  args.unshift('--config', '{"bundle":{"createUpdaterArtifacts":true}}')
}

const tauri = join(root, 'node_modules/@tauri-apps/cli/tauri.js')
const { status } = spawnSync(process.execPath, [tauri, 'build', ...args], { cwd: root, stdio: 'inherit', env })
if (status !== 0) process.exit(status ?? 1)

if (signed) {
  const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  const folder = join(root, 'src-tauri/target/release/bundle/nsis')
  const setup = `Alula_${version}_x64-setup.exe`
  const latest = {
    version,
    platforms: {
      'windows-x86_64': {
        url: `https://github.com/treacheryy/alula/releases/download/v${version}/${setup}`,
        signature: readFileSync(join(folder, `${setup}.sig`), 'utf8'),
      },
    },
  }
  writeFileSync(join(folder, 'latest.json'), JSON.stringify(latest, null, 2) + '\n')
}
