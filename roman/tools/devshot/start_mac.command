#!/bin/bash
# [2026-12-17] ORBITAL 試し撮り：ダブルクリックで、テスト版（stage/base の最新）に合わせてから受け取り役を起動し、ブラウザで開く。
# 写真はデスクトップの orbital_shots/<日時>/ に入る。止めるときはこの窓で Ctrl+C。
SELF="$0"   # デスクトップに置いた別名（シンボリックリンク）から開いても、本物の場所に戻る
while [ -L "$SELF" ]; do L="$(readlink "$SELF")"; case "$L" in /*) SELF="$L" ;; *) SELF="$(dirname "$SELF")/$L" ;; esac; done
cd "$(dirname "$SELF")/../../.." || exit 1
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"   # Finder から開いたときに Node が見つかるように
[ -z "$(command -v node)" ] && [ -s "$HOME/.nvm/nvm.sh" ] && . "$HOME/.nvm/nvm.sh" >/dev/null 2>&1
if ! command -v node >/dev/null 2>&1; then echo "Node が見つかりません。ノラに知らせてください（入れるかどうかは本人の判断）。"; read -r -p "Enter で閉じます"; exit 1; fi
if [ -z "$(git status --porcelain --untracked-files=no)" ]; then
  # 浅い clone や main だけの clone でも取れるように、取った先（FETCH_HEAD）へ早送りする
  if git fetch -q origin stage/base; then
    { git checkout -q stage/base 2>/dev/null || git checkout -q -b stage/base FETCH_HEAD; } && git merge -q --ff-only FETCH_HEAD \
      && echo "最新の試験版：$(git rev-parse --short HEAD)" \
      || echo "（最新への更新はできませんでした。今の版で起動します）"
  else
    echo "（最新への更新はできませんでした。今の版で起動します）"
  fi
else
  echo "（手元に変更があるので、更新せずに今の版で起動します）"
fi
node roman/tools/devshot/server.mjs --open
