# Which coding agents rewrite the conversation they send to Claude Opus 5.6

Claude Opus 5.6 and Sonnet 5.6 return a 400 when something in front of a thinking block has changed since the model wrote it. The system prompt and the tool list count as well as the messages:

```
messages.1.content.0: Invalid `signature` in `thinking` block. The block is bound to a different conversation.
```

We recorded what nine coding agents send in a three-question conversation. A file was added to the repo after the first question, and `AGENTS.md` was edited after the second.

![Results for nine agents](results/2026-12-22.png)

Claude Code and OpenCode told the model about the edited rules and kept everything. Pi also kept everything, but in an open session it does not tell the model that the rules changed. The other six lost earlier thinking in at least one case.

## Results, 22 December 2026

The percentage is the part of the previous prompt that came back unchanged from the start, in characters. Our conversation is short, so most of it is tools and system prompt. In a long session the conversation is the larger part, and it all sits after the system prompt: the share that survives is much lower.

| Agent | Same session, rules edited | Resumed, file added | Resumed, rules edited | Told about the edited rules |
| --- | --- | --- | --- | --- |
| Claude Code 2.1.355 | 100% | 100% | 100% | yes |
| OpenCode 2.6.7 | 100% | 100% | 100% | yes |
| Pi 1.11.0 | 100% | 100% | 100% | after a resume |
| Cline 3.0.77 | 74%, sends no thinking | not tested | not tested | yes |
| Qwen Code 0.31.0 | 100% | 90%, thinking dropped | 38%, thinking dropped | after a resume |
| Kilo Code 7.10.0 | 79%, thinking dropped | 100% | 76%, thinking dropped | yes |
| Continue CLI 1.5.47 | 73%, sends no thinking | 78%, sends no thinking | 72%, sends no thinking | yes |
| Goose 1.64.0 | 65%, thinking dropped | 100% | 65%, every call refused once | yes |
| Crush 1.1.0 | 100% | 54%, refused once | 53%, refused once | after a resume |

Every cell was run twice with the same outcome. With no file changed, all nine kept 100% in an open session. The numbers for each run are in [results/2026-12-22.csv](results/2026-12-22.csv).

What changed, agent by agent:

- **Crush and Continue CLI** put `git status` in the system prompt. Continue tells the model that it "will not update during the conversation", and Crush calls it a "snapshot at conversation start". Both build it again when you resume, so one new file is enough.
- **Goose and Kilo Code** keep the text of `AGENTS.md` in the system prompt and replace it when the file changes.
- **Qwen Code** does both on a resume: rules in the system prompt, file tree and git status in the first message.
- **Goose 1.64.0** does not recognise Opus 5.6 in `goose run`. It leaves out the thinking settings and asks for at most 4,096 output tokens. The same command with Opus 5.5 is right, and so is `goose session` with 5.6.
- **Aider 0.86.2** is not in the table because every request is refused: it sends `temperature: 0`. With `use_temperature: false` for the model in `.aider.model.settings.yml`, all three questions went through.

If you are here because of that 400, [this guide](https://aigrow.gg/articles/claude-invalid-signature-thinking-block?utm_source=github&utm_medium=readme&utm_campaign=agent-history) explains what sets it off and how to fix it in your own code or in the agent you use.

## What it costs you

**Thinking.** Agents that send `block_binding.prefix_mismatch_behavior: "drop_block"` get no error. The API leaves out the thinking that no longer matches, and the model goes on without it. Agents that don't send it get the 400, and the ones we tested then retry with no thinking at all.

**Cache.** Everything after the first changed character has to be written to the cache again. On Opus 5.6 Anthropic charges $0.20 per million tokens to read the cache and $5 to write it, so 100,000 tokens cost $0.50 to write again and $0.02 to read. This matters in an open session or a quick resume. If you come back after the cache has expired, you pay for the write whatever the agent does.

## What we did not test

- The real API. `mock.mjs` applies the rules in Anthropic's documentation and calls no model. The requests are what the agents send; the 400 comes from us. The same error on the real API is reported in [goose #14241](https://github.com/aaif-goose/goose/issues/14241).
- Long sessions, compaction, MCP servers, plugins and any setting other than the default.
- Sonnet 5.6, which has the same rule.
- Whether answers get worse when earlier thinking is lost.
- Resuming in Cline, which needs a terminal we did not script.

## Run it yourself

Linux with Node 22, Python 3, git and bubblewrap. No API key: the agents get a fake one.

The agents run shell commands without asking, so `sandbox.sh` puts each one in a box that starts from an empty root. It sees the system's programs in `/usr`, this folder read-only, and an empty home of its own. It has no network but its own, and none of your environment variables. `./check-box.sh` tests this on your computer with system tools only; run it before you install anything. During `./install.sh` the box shares your network, so a package's install script can reach it, but not your files.

```
./check-box.sh     # every line must say "closed"
./install.sh       # the agents, in .packages
mkdir -p bin       # put the goose and opencode binaries here
./all.sh           # everything, about 20 minutes
./all.sh crush     # one agent
```

To add an agent, write `agents/<name>.sh` with a `turn` function that asks one question and resumes on the second, and add its start command to `live.sh`.

**Correction.** Until this change, this page said that the agents had no view of your files. That was wrong: the first `sandbox.sh` hid only your home and temporary folders. An agent could read other disks, reach your network and read the environment variables of the shell that started it. If you used it, take the new script. The results of 22 December 2026 were recorded with the first script, so those agents had a network. The nine agents have not been run again in the new box yet.

If a newer version behaves differently, open an issue with your `results.csv` and we will update the table.

## Who made this

[AIGROW](https://aigrow.gg/ai-api?utm_source=github&utm_medium=readme&utm_campaign=agent-history), an independent reseller of API credit for Claude, GPT, Gemini and Grok. We sell to people who use these agents, so we wanted to know what each one does to a bill. We have no tie to Anthropic or to any project in the table. MIT licence.
