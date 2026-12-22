// Turns the recorded requests into a table and a CSV. Usage: node report.mjs <logs dir> [out.csv]
import fs from 'node:fs'
const [dir = 'logs', csv = 'results.csv'] = process.argv.slice(2)
const EVENTS = { 1: 'start', 2: 'file added', 3: 'rules edited' }
const QUESTIONS = ['What is the first word in notes.txt?', 'And is there a second file', 'Thanks. What is the first word']
const RULE = 'Answer in one sentence'

const clean = (v) => Array.isArray(v) ? v.map(clean)
  : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).filter((k) => k !== 'cache_control').sort().map((k) => [k, clean(v[k])]))
    : v
const blocks = (c) => typeof c === 'string' ? [{ type: 'text', text: c }] : (c ?? [])
const thinkingIn = (b) => b.messages.flatMap((m) => blocks(m.content)).filter((x) => x.type === 'thinking').length
const asked = (b) => QUESTIONS.filter((q) => JSON.stringify(b.messages).includes(q)).length
// The prompt in the order the cache reads it: tools, system, messages. Thinking is counted apart.
const parts = (b) => [
  ...(b.tools ?? []).map((t) => JSON.stringify(clean(t))),
  ...blocks(b.system).map((s) => JSON.stringify(clean(s))),
  ...b.messages.flatMap((m) => blocks(m.content).filter((c) => c.type !== 'thinking').map((c) => m.role + JSON.stringify(clean(c)))),
]
// Share of the previous prompt, in characters, that the next request repeats from the start.
const kept = (before, after) => {
  const all = before.reduce((n, s) => n + s.length, 0)
  let same = 0
  for (let i = 0; i < before.length && before[i] === after[i]; i++) same += before[i].length
  return same / all
}

const rows = []
for (const file of fs.readdirSync(dir).filter((x) => x.endsWith('.jsonl')).sort()) {
  const [, session, pass, still, agent] = file.match(/^(live|resume)(\d)(still)?-(.+)\.jsonl$/) ?? []
  if (!agent) continue
  const all = fs.readFileSync(`${dir}/${file}`, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l))
    .filter((r) => /5[-.]6/.test(r.body.model))
  // Titles, suggestions and memory jobs run beside the conversation. The conversation has the full tool list.
  const most = Math.max(0, ...all.map((r) => r.body.tools?.length ?? 0))
  const main = all.filter((r) => (r.body.tools?.length ?? 0) === most && asked(r.body)
    && !/memory|SUGGESTION MODE/i.test(JSON.stringify(r.body.messages.at(-1)).slice(0, 400)))
  let last = null
  for (const turn of [1, 2, 3]) {
    const mine = main.filter((r) => asked(r.body) === turn)
    if (!mine.length) continue
    let share = 1
    for (const r of mine) { if (last) share = Math.min(share, kept(parts(last.body), parts(r.body))); last = r }
    const body = mine.at(-1).body
    rows.push({
      agent, session, pass: still ? 'control' : pass, step: still && turn > 1 ? 'nothing changed' : EVENTS[turn],
      requests: mine.length, refused: mine.filter((r) => r.errors.length).length,
      prompt_kept_percent: Math.round(share * 100),
      thinking_sent_back: thinkingIn(body), drop_block: body.thinking?.block_binding?.prefix_mismatch_behavior === 'drop_block',
      changed: [...new Set(mine.flatMap((r) => r.changed.flatMap((c) => c.changed)).map((c) => c.replace(/ \d+$/, '')))].join(' + '),
      model_sees_new_rule: turn === 3 && !still ? JSON.stringify([body.system, body.messages]).includes(RULE) : '',
      first_error: (mine.find((r) => r.errors.length)?.errors[0] ?? '').replace(/"/g, "'").slice(0, 140),
    })
  }
}
const head = Object.keys(rows[0])
fs.writeFileSync(csv, [head, ...rows.map((r) => head.map((h) => /[,"]/.test(String(r[h])) ? `"${r[h]}"` : r[h]))].map((r) => r.join(',')).join('\n') + '\n')
for (const r of rows) console.log(r.agent.padEnd(9), `${r.session} ${r.pass}`.padEnd(15), r.step.padEnd(16), `${r.requests} requests`, `${r.refused} refused`, `${r.prompt_kept_percent}% kept`.padEnd(10), `thinking ${r.thinking_sent_back}`, r.drop_block ? 'drop_block' : '', r.changed, r.model_sees_new_rule === '' ? '' : `new rule seen: ${r.model_sees_new_rule}`)
