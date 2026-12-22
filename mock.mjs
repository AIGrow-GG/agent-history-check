// A local stand-in for the Claude Messages API that applies the request rules
// Anthropic documents for claude-opus-5-6 and claude-sonnet-5-6 (read 22 Dec 2026).
// It calls no model. Usage: node mock.mjs <port> <log.jsonl>
import http from 'node:http'
import fs from 'node:fs'
import crypto from 'node:crypto'

const [port, logPath] = [Number(process.argv[2] ?? 8898), process.argv[3] ?? 'requests.jsonl']
const blocks = new Map() // signature -> { prefix, previous }
let n = 0

const clean = (v) => Array.isArray(v) ? v.map(clean)
  : v && typeof v === 'object'
    ? Object.fromEntries(Object.keys(v).filter((k) => k !== 'cache_control').sort().map((k) => [k, clean(v[k])]))
    : v
const asBlocks = (c) => typeof c === 'string' ? (c ? [{ type: 'text', text: c }] : []) : (c ?? [])
const isThinking = (b) => b.type === 'thinking' || b.type === 'redacted_thinking'
// Thinking blocks are not compared as content, only their order is.
const prefixOf = (body, i, j) => {
  const msgs = []
  for (let k = 0; k <= i && k < body.messages.length; k++) {
    const m = body.messages[k]
    const content = asBlocks(m.content).slice(0, k === i ? j : undefined).filter((b) => !isThinking(b))
    if (content.length) msgs.push({ role: m.role, content: clean(content) })
  }
  return { system: clean(asBlocks(body.system)), tools: clean(body.tools ?? []), messages: msgs }
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const whatChanged = (then, now) => {
  const out = []
  if (!same(then.system, now.system)) out.push('system')
  if (!same(then.tools, now.tools)) out.push('tools')
  const len = Math.max(then.messages.length, now.messages.length)
  for (let k = 0; k < len; k++) if (!same(then.messages[k], now.messages[k])) out.push(`message ${k}`)
  return out
}

function check(body, headers) {
  const errors = []
  // Other models a tool calls on the side (a title from a small model) have other rules.
  if (!/claude-(opus|sonnet)-5[-.]6/.test(body.model)) return { errors, changed: [] }
  const t = body.thinking
  if (t?.type === 'disabled') errors.push('"thinking.type.disabled" is not supported for this model. Use "thinking.type.adaptive" and to minimize thinking, set "output_config.effort" to "low".')
  if (t?.type === 'between_tools') errors.push('"thinking.type.between_tools" is not supported for this model.')
  if (t?.type === 'enabled') errors.push('"thinking.type.enabled" is not supported for this model. Use "thinking.type.adaptive" and "output_config.effort" to control thinking behavior.')
  const newest = headers['anthropic-version'] === '2026-10-21'
  if (body.temperature != null && (newest || body.temperature !== 1)) errors.push('`temperature` is not supported for this model.')
  if (body.top_p != null && (newest || body.top_p !== 0.99)) errors.push('`top_p` is not supported for this model.')
  if (body.top_k != null) errors.push('`top_k` is not supported for this model.')
  if (['any', 'tool'].includes(body.tool_choice?.type)) errors.push('tool_choice: type "tool" and "any" are not supported for this model.')
  if (body.speed === 'fast') errors.push('this model does not support the `speed` parameter')
  if (body.messages?.at(-1)?.role === 'assistant') errors.push('This model does not support assistant message prefill. The conversation must end with a user message.')
  if (body.max_tokens == null) errors.push('max_tokens: Field required')
  for (const tool of body.tools ?? []) {
    if (tool.strict && /"nullable":/.test(JSON.stringify(tool.input_schema))) errors.push(`tools: property 'nullable' in ${tool.name} is not supported`)
  }
  const found = []
  let previous = null
  let first = true
  body.messages?.forEach((m, i) => asBlocks(m.content).forEach((b, j) => {
    if (!isThinking(b)) return
    const known = blocks.get(b.signature)
    const path = `messages.${i}.content.${j}`
    if (!known) { errors.push(`${path}: Invalid \`signature\` in \`thinking\` block`); return }
    const changed = whatChanged(known.prefix, prefixOf(body, i, j))
    if (!first && known.previous !== previous) changed.push('a thinking block in between is missing')
    if (changed.length) found.push({ path, changed })
    previous = b.signature
    first = false
  }))
  if (found.length && t?.block_binding?.prefix_mismatch_behavior !== 'drop_block') {
    errors.push(`${found[0].path}: Invalid \`signature\` in \`thinking\` block. The block is bound to a different conversation. Remove the block, or set \`thinking.block_binding.prefix_mismatch_behavior\` to "drop_block".`)
  }
  return { errors, changed: found }
}

const SHELL = /^(bash|shell|exec|exec_command|execute_command|run_shell_command|run_command|run_commands|terminal|developer__shell|shell_command|execute)$/i
const READ = /^(read|read_file|view|read_files|text_editor)$/i
function toolCall(tools, step) {
  const command = step === 0 ? 'cat notes.txt' : 'ls -la'
  const tool = tools.find((x) => SHELL.test(x.name)) ?? tools.find((x) => READ.test(x.name))
  if (!tool) return null
  const fill = (name, s) => {
    if (/^(command|cmd|script)$/.test(name)) return s.type === 'array' ? [command] : command
    if (name === 'commands') return s.items?.type === 'object' ? [{ command }] : [command]
    if (/path|file/.test(name)) return s.type === 'array' ? [process.cwd() + '/notes.txt'] : process.cwd() + '/notes.txt'
    if (s.enum) return s.enum[0]
    if (s.default !== undefined) return s.default
    return { string: 'Read the notes', boolean: false, number: 1000, integer: 1000, array: [], object: {} }[Array.isArray(s.type) ? s.type[0] : s.type] ?? 'x'
  }
  const props = tool.input_schema?.properties ?? {}
  const names = new Set([...(tool.input_schema?.required ?? []), ...Object.keys(props).filter((k) => /^(command|commands|cmd|script)$/.test(k))])
  return { name: tool.name, input: Object.fromEntries([...names].map((k) => [k, fill(k, props[k] ?? {})])) }
}

function plan(body) {
  const tools = body.tools ?? []
  let results = 0
  for (let i = body.messages.length - 1; i >= 0; i--) {
    const c = asBlocks(body.messages[i].content)
    if (body.messages[i].role === 'assistant' || body.messages[i].role === 'system') continue
    const r = c.filter((b) => b.type === 'tool_result').length
    if (!r) break
    results += r
  }
  const call = results < 2 && tools.length ? toolCall(tools, results) : null
  const text = call ? null : tools.length ? `The first word in notes.txt is "alpha". (answer ${n})` : 'Read notes file'
  return { call, text, results }
}

const server = http.createServer((req, res) => {
  let raw = ''
  req.on('data', (d) => { raw += d })
  req.on('end', () => {
    const url = req.url.split('?')[0]
    const json = (code, o) => { res.writeHead(code, { 'content-type': 'application/json', 'request-id': 'req_local' }); res.end(JSON.stringify(o)) }
    const model = (id) => ({ type: 'model', id, display_name: id, created_at: '2026-12-21T00:00:00Z', max_input_tokens: 1000000, max_tokens: 128000 })
    if (url.endsWith('/models')) return json(200, { data: ['claude-opus-5-6', 'claude-sonnet-5-6'].map(model), has_more: false, first_id: 'claude-opus-5-6', last_id: 'claude-sonnet-5-6' })
    if (/\/models\//.test(url)) return json(200, model(url.split('/').pop()))
    if (url.endsWith('/count_tokens')) return json(200, { input_tokens: Math.round(raw.length / 4) })
    if (!url.endsWith('/messages')) return json(req.method === 'HEAD' || req.method === 'GET' ? 200 : 404, {})
    let body
    try { body = JSON.parse(raw) } catch { return json(400, { type: 'error', error: { type: 'invalid_request_error', message: 'bad json' } }) }
    n++
    const { errors, changed } = check(body, req.headers)
    const { call, text, results } = plan(body)
    fs.appendFileSync(logPath, JSON.stringify({ n, at: Date.now(), ua: req.headers['user-agent'], version: req.headers['anthropic-version'], beta: req.headers['anthropic-beta'], errors, changed, results, body }) + '\n')
    if (errors.length) return json(400, { type: 'error', error: { type: 'invalid_request_error', message: errors[0] }, request_id: 'req_local' })

    const signature = 'sig' + crypto.randomBytes(24).toString('base64')
    let previous = null
    body.messages.forEach((m) => asBlocks(m.content).forEach((b) => { if (isThinking(b)) previous = b.signature }))
    blocks.set(signature, { prefix: prefixOf(body, body.messages.length, 0), previous })
    const thinking = body.thinking?.display === 'summarized' ? 'I should look at the file.' : ''
    const second = call ? { type: 'tool_use', id: 'toolu_' + crypto.randomBytes(8).toString('hex'), name: call.name, input: call.input } : { type: 'text', text }
    const usage = { input_tokens: Math.round(raw.length / 4), output_tokens: 40, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 }
    const head = { id: 'msg_' + crypto.randomBytes(8).toString('hex'), type: 'message', role: 'assistant', model: body.model, stop_sequence: null }
    const stop_reason = call ? 'tool_use' : 'end_turn'
    if (!body.stream) return json(200, { ...head, content: [{ type: 'thinking', thinking, signature }, second], stop_reason, usage })
    res.writeHead(200, { 'content-type': 'text/event-stream', 'request-id': 'req_local' })
    const ev = (type, o) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...o })}\n\n`)
    ev('message_start', { message: { ...head, content: [], stop_reason: null, usage } })
    ev('content_block_start', { index: 0, content_block: { type: 'thinking', thinking: '', signature: '' } })
    if (thinking) ev('content_block_delta', { index: 0, delta: { type: 'thinking_delta', thinking } })
    ev('content_block_delta', { index: 0, delta: { type: 'signature_delta', signature } })
    ev('content_block_stop', { index: 0 })
    if (call) {
      ev('content_block_start', { index: 1, content_block: { type: 'tool_use', id: second.id, name: second.name, input: {} } })
      ev('content_block_delta', { index: 1, delta: { type: 'input_json_delta', partial_json: JSON.stringify(second.input) } })
    } else {
      ev('content_block_start', { index: 1, content_block: { type: 'text', text: '' } })
      ev('content_block_delta', { index: 1, delta: { type: 'text_delta', text } })
    }
    ev('content_block_stop', { index: 1 })
    ev('message_delta', { delta: { stop_reason, stop_sequence: null }, usage: { output_tokens: 40 } })
    ev('message_stop', {})
    res.end()
  })
})
server.listen(port, '127.0.0.1', () => console.log(`listening on ${port}`))
