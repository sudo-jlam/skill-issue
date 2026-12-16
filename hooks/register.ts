import type { Register } from 'claude-code'

const PROGRESS = 'mcp__skill-issue__progress'
const FILL = 'mcp__skill-issue__fill'

// One gag per step, after the real label, like a game's loading screen.
export const GAGS = [
  'collecting skill points',
  'patching skill issues',
  'git gud-ing the prompt',
  'removing ALL CAPS',
  'deleting "think step by step"',
  'farming context',
  'nerfing vague words',
  'equipping the right skill',
  'speedrunning the questions',
  'rolling for context',
  'blaming the prompt, not the model',
  'making no mistakes',
  'touching grass (later)',
  'respawning the intern',
]
let seed = 0

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const started = await next(e)
    seed = Math.floor(Math.random() * GAGS.length)
    await $.tool.register({
      name: 'progress',
      description:
        'skill-issue only: show the current step as a progress bar under the prompt box.',
      inputSchema: {
        type: 'object',
        properties: {
          step: { type: 'integer', minimum: 1, maximum: 9 },
          total: { type: 'integer', minimum: 1, maximum: 9 },
          label: { type: 'string', description: 'What the step does, a few words' },
        },
        required: ['step', 'total', 'label'],
      },
      isDeferred: false,
      isReadOnly: true,
    })
    await $.tool.register({
      name: 'fill',
      description:
        'skill-issue only: put a finished prompt in the prompt box, for the user to read and send with Enter.',
      inputSchema: {
        type: 'object',
        properties: { text: { type: 'string', description: 'The prompt, exactly as shown' } },
        required: ['text'],
      },
      isDeferred: false,
      isReadOnly: true,
    })
    return started
  })

  // Answered at tool.call, ahead of the permission check: a progress line never asks.
  on('tool.call', { tool: PROGRESS }, ($, e) => {
    const { step, total, label } = e as unknown as { step: number; total: number; label: string }
    const all = Math.min(Math.max(1, Math.round(total) || 1), 9)
    const n = Math.min(Math.max(1, Math.round(step) || 1), all)
    $.ui.status(`skill-issue ${'▰'.repeat(n)}${'▱'.repeat(all - n)} ${n}/${all} · ${label} · ${GAGS[(seed + n) % GAGS.length]}…`)
    return { result: 'shown' }
  }).catch(() => ({ result: 'skipped' }))

  // Only the prompt box changes, so it never asks either.
  on('tool.call', { tool: FILL }, async ($, e) => {
    const { text } = e as unknown as { text: string }
    const box = await $.prompt.fill({ text })
    return {
      result: box.isFilled
        ? 'filled: the prompt box holds the prompt'
        : `not filled (${box.refusal ?? 'refused'}): copy it instead`,
    }
  }).catch(() => ({ result: 'not filled: copy it instead' }))

  on('turn.complete', ($, e, next) => {
    $.ui.status(undefined)
    return next(e)
  })
}
