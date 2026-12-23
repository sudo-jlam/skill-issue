import type { EngineInterface } from 'claude-code'

// Small helpers that more than one part of the plugin needs
export const slug = (name: string) => name.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'prompt'
export const quote = (s: string) => "'" + s.replaceAll("'", "'\\''") + "'"
export const shellPath = (p: string) => (p === '~' ? '"$HOME"' : p.startsWith('~/') ? '"$HOME"' + quote(p.slice(1)) : quote(p))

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
