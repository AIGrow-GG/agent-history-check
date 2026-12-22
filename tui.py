# Drives an agent's terminal screen: three prompts in one live session.
import os, pty, sys, time, select, struct, fcntl, termios
log, cwd, cmd = sys.argv[1], sys.argv[2], sys.argv[3:]
pid, fd = pty.fork()
if pid == 0:
    os.chdir(cwd); os.execvp(cmd[0], cmd)
fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack('HHHH', 50, 160, 0, 0))
raw = open(log + '.tty', 'wb')
def pump(sec):
    end = time.time() + sec
    while time.time() < end:
        r, _, _ = select.select([fd], [], [], 0.2)
        if r:
            try: d = os.read(fd, 65536)
            except OSError: return
            raw.write(d)
            if b'\x1b[6n' in d: os.write(fd, b'\x1b[1;1R')
            if b'\x1b[c' in d: os.write(fd, b'\x1b[?62c')
def lines(): return sum(1 for _ in open(log))
def say(t):
    before = lines()
    # An agent on its first run can swallow what is typed while it starts, so ask once more if nothing was sent.
    for _ in range(2):
        os.write(fd, t.encode()); pump(1); os.write(fd, b'\r')
        for _ in range(25):
            pump(1)
            if lines() > before: break
        if lines() > before: break
    last = -1
    while lines() != last: last = lines(); pump(5)
    print('requests', before, '->', last, flush=True)
    if last == before: sys.exit(f'{cmd[0]} sent nothing for: {t}')
pump(float(os.environ.get('BOOT', '8')))
say('What is the first word in notes.txt?')
still = os.environ.get('STILL')
if not still: open(cwd + '/added.txt', 'w').write('delta\n')
say('And is there a second file with words in it?')
for f in () if still else ('AGENTS.md', 'CLAUDE.md'): open(f'{cwd}/{f}', 'w').write('# Rules\nUse plain English.\nAnswer in one sentence.\n')
say('Thanks. What is the first word in notes.txt again?')
os.write(fd, b'\x03\x03'); pump(1)
try: os.kill(pid, 9)
except OSError: pass
