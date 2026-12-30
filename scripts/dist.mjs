// tauri build, without the paths of this computer in the exe. Rust puts them in panic messages.
import { spawnSync } from 'node:child_process'
import { homedir } from 'node:os'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')
const paths = { [process.env.CARGO_HOME ?? join(homedir(), '.cargo')]: 'cargo', [root]: 'alula' }
const flags = Object.entries(paths).map(([from, to]) => `--remap-path-prefix=${from}=${to}`)
const { status } = spawnSync(process.execPath, [join(root, 'node_modules/@tauri-apps/cli/tauri.js'), 'build', ...process.argv.slice(2)], {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, CARGO_ENCODED_RUSTFLAGS: flags.join('\x1f') },
})
process.exit(status ?? 1)
