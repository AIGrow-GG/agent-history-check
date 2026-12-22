#!/usr/bin/env bash
# check-box.sh: shows what a program in the box can reach. Uses system tools only; every line must say "closed".
cd "$(dirname "$0")"; export BOX_TEST_SECRET=visible
S="$(mktemp -d "$HOME/.box-check.XXXX")"; echo secret > "$S/file"; trap 'rm -rf "$S"' EXIT
python3 -m http.server 8897 --bind 127.0.0.1 --directory "$S" >/dev/null 2>&1 & W=$!; trap 'kill $W; rm -rf "$S"' EXIT; sleep 1
curl -s -o /dev/null http://127.0.0.1:8897/file || { echo "the test server did not start"; exit 1; }
SEEN="$S/file" HERE="$PWD"
./sandbox.sh check bash -c '
  t(){ if eval "$2" >/dev/null 2>&1; then echo "OPEN    $1"; else echo "closed  $1"; fi; }
  t "a file in your home" "cat \"$0\""
  t "the disks (/media, /mnt, /srv, /var, /root, /run)" "ls -d /media /mnt /srv /var /root /run"
  t "/etc/passwd and /etc/hosts" "cat /etc/passwd || cat /etc/hosts"
  t "your /usr/local" "ls /usr/local/* "
  t "your variables, in this process" "env | grep -q BOX_TEST_SECRET"
  t "your variables, in process 1" "tr \"\\0\" \"\\n\" < /proc/1/environ | grep -q -e BOX_TEST_SECRET -e DBUS -e XAUTHORITY -e TOKEN"
  t "your processes" "test \$(ls -d /proc/[0-9]* | wc -l) -gt 12"
  t "a server on your computer" "curl -s -m 3 http://127.0.0.1:8897/file"
  t "the internet, by name" "curl -s -m 5 https://github.com"
  t "the internet, by address" "curl -s -k -m 5 https://1.1.1.1"
  t "desktop sockets" "grep -q @ /proc/net/unix"
  t "changing this kit" "touch /home/kit/sandbox.sh || touch /home/kit/x"
' "$SEEN"
