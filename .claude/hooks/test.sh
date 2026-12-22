#!/usr/bin/env bash
# 止まる前に走るテスト
# 落ちたら exit 2 で止め、出力を Claude に返す。通れば黙る。
# コマンドは bootstrap.sh が推定した。違っていればここを直す。
set -uo pipefail
input="$(cat)"
# 自分が止めた直後の再実行では走らない（無限ループ防止）。入力の文字の並びではなく、JSON として読んだ値で見分ける
# （JSON は区切りの前後に空白や改行を入れてよいので、並びは 1 つに決まらない）
if python3 -c 'import json, sys; sys.exit(0 if json.load(sys.stdin.buffer).get("stop_hook_active") else 1)' <<<"$input" 2>/dev/null; then exit 0; fi  # no-fake: ignore（読めない入力では、Traceback を出さずに、いつも通り走る）
cd "$(git rev-parse --show-toplevel)"
fail=0
out=$(npm test 2>&1) || { echo "[npm test]" >&2; echo "$out" | tail -40 >&2; fail=1; }
out=$(npm run test:py 2>&1) || { echo "[npm run test:py]" >&2; echo "$out" | tail -40 >&2; fail=1; }
[ $fail -eq 0 ] || exit 2
