#!/bin/zsh
# 把本仓库的模组同步到本机 Folia，并重新绑定「启用」信任摘要。
#
# 用法（Folia 必须已完全退出，否则 App 退出时会用旧 digest 覆盖 mod-system.json）：
#   osascript -e 'tell application "Folia" to quit'; sleep 3; ./sync.sh; open -a Folia
#
# 为什么要重算摘要：宿主把「允许这个模组运行」绑在目录内容的 sha256 上
# （electron/modSystem/modDigest.cjs）。改动过 client.mjs 后摘要必然变化，
# 不重写的话下次启动会被判为 trustStale → 模组被禁用，要在模组面板里手动重新启用。
# 这里直接用宿主自己的算法算，保证逐字节一致。
set -e

MOD_ID=lyric-ai-director-plus
HERE="$(cd "$(dirname "$0")" && pwd)"
DEST="$HOME/Library/Application Support/Folia/mods/$MOD_ID"
SYSTEM="$HOME/Library/Application Support/Folia/mod-system.json"
APP="/Applications/Folia.app"
DIGEST_MODULE="$APP/Contents/Resources/app.asar/electron/modSystem/modDigest.cjs"

if pgrep -x Folia >/dev/null; then
  echo "⚠ Folia 还在运行：先完全退出，否则改动不生效（digest 会被旧的覆盖）" >&2
  exit 1
fi

mkdir -p "$DEST"
rsync -a --delete --exclude '.DS_Store' "$HERE/lyric-ai-director-plus/" "$DEST/"

DIGEST=$(ELECTRON_RUN_AS_NODE=1 "$APP/Contents/MacOS/Folia" -e \
  'console.log(require(process.argv[1]).computeModDigest(process.argv[2]))' "$DIGEST_MODULE" "$DEST" | tail -1)

if [[ "$DIGEST" != sha256:* ]]; then
  echo "✗ 算不出摘要：$DIGEST" >&2
  exit 1
fi

node -e '
const fs = require("fs");
const [system, id, digest] = process.argv.slice(1);
const doc = JSON.parse(fs.readFileSync(system, "utf8"));
doc.mods = doc.mods || {};
doc.mods.enabled = doc.mods.enabled || {};
doc.mods.enabled[id] = { enabled: true, digest, confirmedAt: new Date().toISOString() };
fs.writeFileSync(system, JSON.stringify(doc));
' "$SYSTEM" "$MOD_ID" "$DIGEST"

echo "✓ 已同步 $MOD_ID（$DIGEST）"
echo "  打开 Folia 生效：open -a Folia"
