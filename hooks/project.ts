import type { EngineInterface } from 'claude-code'

import { textOf } from './lib'

const STACK = ['next', 'react', 'react-native', 'expo', 'vue', 'nuxt', 'svelte', '@angular/core', 'astro', 'electron', 'tailwindcss', 'gsap', 'motion', 'framer-motion', 'three', 'vite', 'express', 'fastify', 'hono', 'prisma', 'drizzle-orm', '@supabase/supabase-js', 'stripe', 'vitest', 'jest', '@playwright/test', 'cypress']

// What the project in this folder says about itself: its language, its own commands, its rules. Names only, since the
// text of a cloned project is nobody's instruction.
export async function project($: EngineInterface) {
  const cwd = await $.session.cwd().catch(() => '')
  if (!cwd) return ''
  const has = async (f: string) => $.fs.exists(cwd + '/' + f).catch(() => false)
  const [pkg, py, cargo, go, make] = await Promise.all(['package.json', 'pyproject.toml', 'Cargo.toml', 'go.mod', 'Makefile'].map(f => textOf($, cwd + '/' + f)))
  const out: string[] = []
  const langs: string[] = []
  if (pkg) {
    langs.push((await has('tsconfig.json')) ? 'TypeScript' : 'JavaScript')
    const manager = (await has('pnpm-lock.yaml')) ? 'pnpm' : (await has('yarn.lock')) ? 'yarn' : (await has('bun.lock')) ? 'bun' : 'npm'
    try {
      const scripts = Object.keys((JSON.parse(pkg) as { scripts?: object }).scripts ?? {}).filter(s => /^[\w:.-]{1,30}$/.test(s))
      const wanted = scripts.filter(s => /test|lint|check|type|build|format/i.test(s)).slice(0, 8)
      // Which skills fit depends on these
      const { dependencies, devDependencies } = JSON.parse(pkg) as { dependencies?: object; devDependencies?: object }
      const uses = STACK.filter(d => d in { ...dependencies, ...devDependencies })
      if (uses.length > 0) out.push('Built with: ' + uses.join(', '))
      if (wanted.length > 0) out.push('Commands: ' + wanted.map(s => manager + ' run ' + s).join(', '))
    } catch {
      // A broken package.json: the receiving AI will see it
    }
  }
  if (py || (await has('requirements.txt')) || (await has('setup.py'))) langs.push('Python')
  if (py) {
    const tools = ['pytest', 'ruff', 'mypy', 'black'].filter(t => py.includes(t))
    if (tools.length > 0) out.push('Python tools: ' + tools.join(', '))
  }
  if (cargo) langs.push('Rust')
  if (go) langs.push('Go')
  const targets = [...(make ?? '').matchAll(/^([\w-]{1,30}):(?!=)/gm)].map(m => m[1] ?? '').filter(t => /test|lint|check|build/i.test(t)).slice(0, 6)
  if (targets.length > 0) out.push('Make: ' + targets.map(t => 'make ' + t).join(', '))
  const rules: string[] = []
  for (const f of ['CLAUDE.md', '.claude/CLAUDE.md', 'AGENTS.md', 'CONTRIBUTING.md', '.editorconfig']) if (await has(f)) rules.push(f)
  if (rules.length > 0) out.push('Its own rules: ' + rules.join(', '))
  if (langs.length > 0) out.unshift('Language: ' + langs.join(', '))
  return out.join('\n')
}
