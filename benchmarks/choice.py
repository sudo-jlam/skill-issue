#!/usr/bin/env python3
"""Which skill would /prompt choose? Labelled requests, scored without a judge at run time.

  python3 benchmarks/choice.py --check                the needs and the catalog agree (free)
  python3 benchmarks/choice.py --set users --runs 2   160 requests by 16 invented people who know nothing of the plugin (about $1.70 a run)
  python3 benchmarks/choice.py --set final            60 requests written before their author saw the catalog (about $0.60)

seen, blind1 and dev were looked at while the rules were written: use them to improve, never to prove. It asks Sonnet
the two choices of SKILL.md alone, with the real texts and no plugin loaded: the choice, not a whole run.
For `users`, three judges who saw only the request and the bare list of skills said what they would hand over. The
plugin, and each judge, is scored on what the two other judges said.
"""
import argparse, concurrent.futures as cf, json, re, statistics, subprocess, sys, tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
SKILL = HERE.parent / 'skills' / 'prompt'
ANSWER = '\n\nNo skill is installed here and the search tool is not available. Do not write the prompt. Answer only JSON: {"skills": ["names of the catalog skills whose method goes in the prompt or that are offered"]}'
BASE = 'You turn a rough request into a prompt for Claude Code. This is only the step that picks the skills.\n\n'

needs = [l[2:].strip() for l in (SKILL / 'needs.md').read_text().splitlines() if l.startswith('- ')]
names = [n.split(': ')[0] for n in needs]
catalog = [l.split(' | ', 2) for l in (SKILL / 'catalog.md').read_text().splitlines() if re.match(r'#(?!session)[a-z]', l)]
text = (SKILL / 'SKILL.md').read_text()


def between(a, b):
    i = text.index(a)
    return text[i:text.index(b, i)]


def ask(system, message, model):
    problem = ''
    for _ in range(3):
        r = subprocess.run(['claude', '-p', message, '--system-prompt', system, '--model', model, '--effort', 'low', '--tools', '', '--output-format', 'json', '--setting-sources', '', '--max-turns', '1'], capture_output=True, text=True, stdin=subprocess.DEVNULL, cwd=tempfile.gettempdir(), timeout=240)
        try:
            out = json.loads(r.stdout)
            return json.loads(re.search(r'\{.*\}', out['result'], re.S).group(0)), out['total_cost_usd']
        except (ValueError, KeyError, AttributeError):
            problem = (r.stdout + r.stderr)[-300:]
    sys.exit('No answer from claude: ' + problem)


def lines(chosen):
    wanted = {c.split(': ')[0].strip().lower() for c in chosen}
    return '\n'.join('Need: ' + c[1] + ' - ' + c[2] for c in catalog if c[1].lower() in wanted) or 'No line for these needs'


def choose(row, model):
    request = 'Request: ' + row['request'] + ('\n(Project: ' + row['project'] + ')' if row.get('project') else '')
    first, cost = ask(BASE + between('Say to yourself in one sentence', 'No "Context for this run"') + '\n<needs>\n' + '\n'.join('- ' + n for n in needs) + '\n</needs>\n\nAnswer only JSON: {"wants": "the sentence", "needs": ["exact names, or none"]}', request, model)
    chosen = [n for n in first.get('needs') or [] if n.lower() != 'none']
    if not chosen:
        return [], cost
    second, more = ask(BASE + between('The best skill for the job', '2. Read its SKILL.md') + '\n<native>\n' + (SKILL / 'native.md').read_text() + '</native>\n<catalog>\n' + lines(chosen) + '\n</catalog>' + ANSWER, request + '\nWhat they want: ' + str(first.get('wants')), model)
    return second.get('skills') or [], cost + more


def bare(name):
    return re.sub(r'\*|\(.*?\)|^/|@.*', '', str(name)).split(':')[-1].strip().lower()


def score(rows, picks):
    s = {'none kept': 0, 'none asked': 0, 'needs found': 0, 'needs asked': 0, 'needless': 0, 'exact': 0}
    known = {bare(c[2].split(' · ')[0]) for c in catalog if c[2].startswith('**')}
    for row, got in zip(rows, picks):
        got = {bare(g) for g in got} & known
        accept = [{bare(a) for a in n['accept']} for n in row['needs'] if n['accept']]
        fine = set().union(*accept, *[{bare(p) for p in n.get('partial', [])} for n in row['needs']], {'run', 'goal', 'loop'})
        extra = got - fine
        found = sum(bool(a & got) for a in accept)
        s['needless'] += len(extra)
        s['needs asked'] += len(accept)
        s['needs found'] += found
        if not accept:
            s['none asked'] += 1
            s['none kept'] += not extra
        s['exact'] += found == len(accept) and not extra
    return s


def against(pick, one, two):
    good = [{bare(x) for job in v for x in job.get('good', [])} for v in (one, two)]
    fine = {bare(x) for v in (one, two) for job in v for x in job.get('tolerable', [])} | good[0] | good[1]
    pick = pick - {'run', 'goal', 'loop'} if not good[0] & good[1] & pick else pick
    return dict(need=bool(good[0] & good[1]), hit=bool(pick & good[0] & good[1]), none=not good[0] and not good[1], quiet=not pick - fine, named=len(pick), useful=len(pick & fine))


def judged(rows, picks):
    known = {bare(c[2].split(' · ')[0]) for c in catalog if c[2].startswith('**')}
    seats = [(0, 1, 2), (1, 0, 2), (2, 0, 1)]
    def line(name, r):
        need, none = [x for x in r if x['need']], [x for x in r if x['none']]
        return f"{name}: found {sum(x['hit'] for x in need) / len(need):.0%} · none kept {sum(x['quiet'] for x in none) / len(none):.0%} · useful {sum(x['useful'] for x in r) / max(1, sum(x['named'] for x in r)):.0%}"
    judge = lambda row, k: {bare(x) for job in row['votes'][k] for x in job.get('good', [])}
    return [line('run', [against({bare(g) for g in got} & known, row['votes'][a], row['votes'][b]) for row, got in zip(rows, picks) for _, a, b in seats])] + [line(f'judge {k + 1}', [against(judge(row, k), row['votes'][a], row['votes'][b]) for row in rows]) for k, a, b in seats]


def check():
    have = {c[1] for c in catalog}
    wrong = [f'needs.md only: {n}' for n in names if n not in have] + [f'catalog.md only: {n}' for n in sorted(have - set(names))]
    skills = {bare(c[2].split(' · ')[0]) for c in catalog if c[2].startswith('**')}
    for name in ('seen', 'blind1', 'dev', 'final'):
        for l in (HERE / 'choice' / f'{name}.jsonl').read_text().splitlines():
            row = json.loads(l)
            wrong += [f"{name} {row['id']}: no skill {a}" for n in row['needs'] for a in n['accept'] if bare(a) not in skills]
    print('\n'.join(wrong) or f'ok: {len(names)} needs, {len(skills)} skills')
    return 1 if wrong else 0


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('--check', action='store_true')
    p.add_argument('--set', choices=['users', 'final', 'dev', 'seen', 'blind1'], default='final')
    p.add_argument('--runs', type=int, default=1)
    p.add_argument('--model', default='sonnet')
    a = p.parse_args()
    if a.check:
        sys.exit(check())
    rows = [json.loads(l) for l in (HERE / 'choice' / f'{a.set}.jsonl').read_text().splitlines()]
    for i in range(a.runs):
        with cf.ThreadPoolExecutor(10) as pool:
            res = list(pool.map(lambda r: choose(r, a.model), rows))
        if a.set == 'users':
            print('\n'.join(judged(rows, [r[0] for r in res])), f'· ${sum(r[1] for r in res):.2f}')
            continue
        s = score(rows, [r[0] for r in res])
        print(f"run {i + 1}: exact {s['exact']}/{len(rows)} · needs found {s['needs found']}/{s['needs asked']} · none kept {s['none kept']}/{s['none asked']} · needless {s['needless']} · ${sum(r[1] for r in res):.2f}")
