import type { EngineInterface } from 'claude-code'

import { textOf } from './lib'
import { KINDS } from './plan'

// What /cook knows about a kind of work, given to whoever needs it: the one who asks and plans, the one who builds,
// the one who judges the result, the one who tries to break it. Reading the files would stop on a permission question
export const PARTS = ['ask', 'build', 'review', 'break']

const cut = (text: string, heading: string) => text.match(new RegExp('^## ' + heading + '\\n[\\s\\S]*?(?=^## |$(?![\\s\\S]))', 'm'))?.[0].trim() ?? ''

export async function craft($: EngineInterface, kind: string, part: string) {
  const root = $.plugin.root + '/skills/'
  const file = await textOf($, root + 'cook/craft/' + (KINDS.includes(kind) ? kind : 'other') + '.md')
  const more = (name: string) => textOf($, root + 'cook/craft/' + name + '.md')
  if (part === 'break') return more('break')
  if (part === 'review') return [await more('review'), cut(file, 'Review')].join('\n\n')
  if (part === 'build') return [cut(file, 'Build'), ...(['audit', 'other'].includes(kind) ? [] : [await more('look')])].join('\n\n')
  return [cut(file, 'Ask'), cut(file, 'Plan'), ...(kind === 'audit' ? [] : ['<unsaid>\n' + (await textOf($, root + 'prompt/unsaid.md')) + '\n</unsaid>'])].join('\n\n')
}
