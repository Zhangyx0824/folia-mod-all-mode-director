# 全域动画导演 1.0.0（All-Mode Lyric Director）

> **来源与署名**：本模组是衍生作品，不是从零原创。
> `duoduo1232/lyric-ai-director`（MIT）→ `wittyfunn` 的「AI 歌词动画导演 Plus」
> （`lyric-ai-director-plus` 1.1.0，MIT）→ **本版 `all-mode-director`**（作者 `pomepii`）。
> 改动只有一件事：**候选不再只有「官方收录的那几个模式」，而是播放器里现在能用的全部歌词动画模式。**

作为一个**独立模组**发布：`id` 是 `all-mode-director`、`author` 是 `pomepii`、版本从 `1.0.0` 起算，
显示名「全域动画导演」（英文 All-Mode Lyric Director），与上游 `lyric-ai-director-plus` 不共享 id，
装在同一台机器上也不会互相覆盖。

衍生关系如实写在 `mod.json` 的 `description` 末尾，`LICENSE` 也保留了两处上游版权行并新增本版版权——
MIT 要求保留原版权声明，删掉不合规。上架提交的完整署名说明见 `SUBMISSION.md`。

## 改了什么

| 问题（上游 1.1.0） | 现在（1.0.0） |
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

## 以后别人发布的新模组，还生效吗？

生效，而且不需要改这个模组的代码——因为一切都走宿主的活列表，而不是写死的白名单：

| 环节 | 靠什么 | 新模组来时 |
| --- | --- | --- |
| 发现模式 | 每次决策前重读 `folium.visualizer.listModes()` | 装上就出现，`kind:'mod'` 自动识别 |
| 参与打分 | `profileOf()` 永不为空 | 三层兜底任意一层命中就进候选 |
| 认识画面 | 首见时一次 AI 调用（`describeMods` 开关可关） | 画像存 `modeProfiles`，按 mode id + label 判过期 |
| 参数 | 从宿主 `tuning` schema 派生 | 模组模式 tuning 恒为 `{}`，所以只选模式不写参数 |
| 面板 | `modesView()` 实时读 | 新模组自动出现在「模组的动画模式」表格里 |

准确度的真实边界（要说清楚）：AI 拿到的线索只有 **模式 id、宿主 label、来自哪个模组**，
顶多再加上宿主 `tuning` 的选项名（自带模式有，别人模组的是空）。所以

- 模组作者起了说得通的名字（「花笺」「巨幕」「霓虹雨夜」）→ 画像基本可用；
- 叫 `Stage` / `Aurora` / `Viz1` 这种 → AI 只能写保守的中性描述，能选到但不够准；
- 这时最好的办法是**装上后先放着让它选一次，或者在面板里点「让 AI 重新认识这些模式」**，
  再不满意就手动换一次（会进口味学习）。没描述的骨架模式带 0.12 惩罚，不会抢赢已收录的模式。

两个细节：同一模组后加的第二个模式会继承第一个的画像（按 modId 兜底）——同风格通常没事，
风格差太远就改名或手动纠正；模组更新后 label 不变的话缓存不会自动刷新，点面板按钮即可。

## 同步旧模组的偏好（省调用）

模组只能看到自己的数据目录，读不到别的模组——之前用「AI 歌词动画导演」或这个模组旧 id 时算过的
东西本来会全部作废。面板里的「同步旧模组的偏好」按钮把这条补上了：`folium.ui.pickFile` 弹系统文件
对话框，用户选旧的数据文件（`mods-data/<旧id>/mod-data.json`），宿主给出 `folia-mod://_files/<token>`
只读地址，模组 fetch 之后合并。

能认两种历史格式：

| 文件里的键 | 来自 | 内容 |
| --- | --- | --- |
| `song:<source>:<id>` | 本模组 / Plus | `{ b: 歌曲简报, d: 模式选择, u: 手动选择 }` |
| `decisions:online:<source>:<id>` | 第一版 `lyric-ai-director` | `{ mode, params, reason, at }`，没有简报 |

合并规则是**只补缺**：本机已有的简报/选择一概不覆盖；旧文件里指向已下架模式的选择直接丢掉
（避免播放时 setMode 抛错）；口味和「最近用过」只在本机为空时采纳。所以重复导入是安全的。

省多少：有**决策**的歌以后直接套用记忆，播放和「提前准备下一首」都是 **0 次请求**；只有**简报**的
歌省掉“理解这首歌”（2 次 → 1 次）。代价是这些歌在面板里看不到简报和本地打分。

## 面板

播放器面板「AI 导演」新增「模组的动画模式」区块：列出每个模组模式、是否已认识
（已收录 / AI 已认识 / 还没描述）、一句话画面，以及「让 AI 重新认识这些模式」按钮。
发布用的 `preview.jpg` 还没换（是上游的截图，没有旧名字，但也没体现这个新区块）——
想要一张更能说明卖点的图，可以截这一块。

## 开发与同步

```bash
node test/smoke.mjs     # mock 宿主 + mock AI，覆盖选到模组模式、参数拒绝、缓存复用、宿主 schema 派生参数、面板区块、旧模组偏好导入（两种格式 + 只补缺 + 死模式过滤）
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
- 本仓库的 `mod.json` 版本是 `1.0.0`（新模组的第一个版本）。
- 从旧安装迁移过来的做法（一次性，已做过）：把整个 `mods-data/lyric-ai-director-plus/` 复制到
  `mods-data/all-mode-director/`（`mod-data.json` + `secrets.json` 一起走），再删掉旧模组目录与
  旧 id 的信任记录。所以歌单选择、口味、画像缓存、**API 密钥密文**都还在。
- 换 id 唯一搬不过去的是**设置区表单值**：宿主把每个模组的设置存在 localStorage，键是
  `settings:<modId>`，模组自己读不到别人的键。为了让新 id 开箱能用，`mod.json` 对应的设置默认值
  已调成 `provider: deepseek` + `model: deepseek-flash`（作者本机在用的组合）；发布前想给通用默认值，
  改这两处即可。其余开关（省钱、学口味、认识模组模式…）回落到默认值 true。
- 面板 tab id 与命令 id 都带 modId（`folium:all-mode-director:decide` 等），所以**旧 id 的快捷键/菜单
  绑定需要重绑**。
