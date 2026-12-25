import type { EngineInterface } from 'claude-code'

// Small helpers that more than one part of the plugin needs
// Accents go, every alphabet stays: a Japanese name is a name
export const slug = (name: string) => name.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 40) || 'prompt'
export const quote = (s: string) => "'" + s.replaceAll("'", "'\\''") + "'"
export const shellPath = (p: string) => (p === '~' ? '"$HOME"' : p.startsWith('~/') ? '"$HOME"' + quote(p.slice(1)) : quote(p))

// A path from the folder, '' for the folder itself, undefined outside it. Windows writes the same place in three ways
// (C:\, C:/ and Git Bash's /c/), and some Linux systems keep /home in /var
export const inside = (folder: string, path: string) => {
  const plain = (p: string) => p.replaceAll('\\', '/').replace(/(?<=.)\/+$/, '').replace(/^\/([a-zA-Z])(?=\/|$)/, '$1:').replace(/^[A-Z](?=:)/, c => c.toLowerCase()).replace(/^\/var\/home\//, '/home/')
  const [root, file] = [plain(folder), plain(path)]
  return file === root ? '' : file.startsWith(root + '/') ? file.slice(root.length + 1) : undefined
}

export async function dataDir($: EngineInterface) {
  return (await $.process.hookEnv()).CLAUDE_PLUGIN_DATA ?? ''
}
// Undefined when the home folder is unknown
export async function absolute($: EngineInterface, path: string) {
  if (!path.startsWith('~')) return path
  const home = ((await $.env.get('HOME').catch(() => undefined)) || (await $.env.get('USERPROFILE').catch(() => undefined)))?.replaceAll('\\', '/')
  return home ? home + path.slice(1) : undefined
}
// The text of a file, empty when it is not there or cannot be read
export async function textOf($: EngineInterface, path: string) {
  return (await $.fs.exists(path).catch(() => false)) ? (await $.fs.read(path).catch(() => '')).trim() : ''
}
