# AI 歌词动画导演 Plus 1.2.0（本地增强版）

上游：`wittyfunn` 基于 `duoduo1232/lyric-ai-director`（MIT）。本仓库是 1.1.0 的本地分支，
只改了一件事：**候选不再只有「官方收录的那几个模式」，而是播放器里现在能用的全部歌词动画模式**。

## 改了什么

| 问题（1.1.0） | 现在（1.2.0） |
|---|---|
| 模式画像 `PROFILES` 只手写了 15 个自带模式，模组的模式全部落到「其他模式」里，只有一句 id + 名字，AI 无从比较 | 引入模式目录（`src/mode-catalog.mjs`）：自带 + 模组模式一视同仁参与打分 |
| 0.7.26+ 新增的自带模式 `machi` 町景 / `nebbia` 雾笺 / `metaphor` 隐喻 完全没画像 | 补上画像；它们的鼓点效果也补进了 `BEAT_EFFECTS` |
| 模组模式没有参数标签，`setTuning` 会被宿主拒绝（别的模组的旋钮不对外开放） | 模组模式只选模式、不写参数，prompt 里如实说明 |
| 参数白名单 `MODE_PARAMS` 只覆盖 14 个模式，其余模式即使宿主允许写也调不了 | 未收录的模式从 `visualizer.listModes()[].tuning` **派生参数规范**，范围/选项/开关类型都跟宿主一致 |
| 未知模式无从描述 | 第一次遇到时让 AI 写一份画像（一句话画面 + 五轴 + 能量区间 + 适合/不适合 + 意象词），存进 `mod-data.json` 的 `modeProfiles`，此后不再花钱；可在面板里重新认识 |

## 画像的三层来源（`profileOf`）

1. `MOD_MODE_PROFILES`：已上架模组的手写画像，按模式 id 匹配，匹配不到再按 modId 兜底
   （黑胶唱片、多巴胺、动感波光、52Hz、MiSide 掉落、花笺、巨幕）。
2. AI 写的那份（`modeProfiles` 缓存，按 mode id + label 判断是否过期）。
3. 中性骨架（名字用宿主给的 label，五轴 0.5，扣 0.12 分），保证「没描述过也能被选到」，而不是消失。

## 面板

播放器面板「AI 导演」新增「模组的动画模式」区块：列出每个模组模式、是否已认识
（已收录 / AI 已认识 / 还没描述）、一句话画面，以及「让 AI 重新认识这些模式」按钮。

## 开发与同步

```bash
node test/smoke.mjs     # mock 宿主 + mock AI，覆盖选到模组模式、参数拒绝、缓存复用、宿主 schema 派生参数、面板区块
```

改完同步（**Folia 必须完全退出**）：

```bash
osascript -e 'tell application "Folia" to quit'; sleep 3
./sync.sh               # rsync + 用宿主自己的 modDigest.cjs 重算「启用」信任摘要
open -a Folia
```

`sync.sh` 必须重算摘要：市场装的模组被改过内容后，宿主的 `resolveTrust` 会判 trustStale 并**禁用**它，
不重写 `mod-system.json` 就得在模组面板里手动重新启用一次。摘要一定要用宿主自己的算法算
（`ELECTRON_RUN_AS_NODE=1 ... modDigest.cjs`），普通 node 的 `localeCompare` 排序不同会算出另一串值。

## 注意

- 上游文件是 `dev/build.mjs` 打出来的 bundle（`src/*.mjs` 内联成一个个 `const __x = (() => {...})()`）。
  这里直接在该 bundle 上改，新增的模块插在 `// ---- src/mode-catalog.mjs` 处，保持同样的结构。
- 本仓库的 `mod.json` 版本是 1.2.0；若要让市场上的收录版也更新，需另发 `mod-update` issue 并让 CI 重新签名。
