import { expect, test } from 'claude-code/testing'

const told = async ($: any, on: any, files: Record<string, string>) => {
  on('session.cwd', () => ({ value: '/p' }))
  on('session.usage', () => ({ value: { context: {} } }))
  on('process.hookEnv', () => ({ value: { CLAUDE_PLUGIN_DATA: '/data' } }))
  on('fs.exists', (_: any, e: any) => ({ value: e.path.slice(3) in files }))
  on('fs.read', (_: any, e: any) => ({ value: files[e.path.slice(3)] ?? '{"version":"1.0.0"}' }))
  on('skill.prompt', (_: any, e: any) => ({ text: e.text }))
  const { text } = await $.skill.prompt({ skill: 'skill-issue:prompt', text: 'Request: x\n\nIf the request is empty, ask.', frontmatter: {}, source: 'plugin' })
  return text.match(/<project>\n([\s\S]*?)\n<\/project>/)?.[1]
}

test('a web project: language, frameworks, its own commands', async ($, on) => {
  const pkg = { scripts: { dev: 'vite', test: 'vitest', 'lint:fix': 'eslint', 'evil; rm -rf': 'x test' }, dependencies: { react: '19', leftpad: '1' }, devDependencies: { vitest: '3' } }
  expect(await told($, on, { 'package.json': JSON.stringify(pkg), 'tsconfig.json': '{}', 'pnpm-lock.yaml': '', 'CLAUDE.md': 'secret words' })).toBe(
    'Language: TypeScript\nBuilt with: react, vitest\nCommands: pnpm run test, pnpm run lint:fix\nIts own rules: CLAUDE.md',
  )
})

test('a Python project with a Makefile', async ($, on) => {
  expect(await told($, on, { 'pyproject.toml': '[tool.ruff]\n[tool.pytest.ini_options]', Makefile: 'test:\n\tpytest\nrun:\n\tx\nCHECK := 1\n' })).toBe('Language: Python\nPython tools: pytest, ruff\nMake: make test')
})

test('a broken package.json, a Go project and an empty folder', async ($, on) => {
  expect(await told($, on, { 'package.json': '{oops', 'go.mod': 'module x' })).toBe('Language: JavaScript, Go')
})

test('nothing there, nothing said', async ($, on) => {
  expect(await told($, on, {})).toBe('none')
})
