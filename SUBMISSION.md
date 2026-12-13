# folium-compound 模组提交 · 粘贴用文案

## ⚠ 来源与署名（提交时必须在说明里写明）

本模组是**衍生作品**，不是从零原创：

| 上游 | 作者 | 关系 |
| --- | --- | --- |
| `duoduo1232/lyric-ai-director` | duoduo1232 | 最早的原版，MIT |
| `AI 歌词动画导演 Plus`（`lyric-ai-director-plus`） | wittyfunn | 本版代码的直接基础（1.1.0），MIT |
| **本版** `all-mode-director` | pomepii | 只改了模式覆盖范围（自带 + 模组市场安装的全部模式） |

MIT 允许修改与再发布，但要求保留原版权声明，所以：

- `LICENSE` 保留了 `duoduo1232`、`wittyfunn` 两行原版权 + 新增 `pomepii`；
- `mod.json` 的 `description` 末尾明写「衍生自 wittyfunn 的『AI 歌词动画导演 Plus』与 duoduo1232/lyric-ai-director（MIT 许可）」；
- 提交表单里的「我是这个模组的作者，或有权代表作者提交」按衍生作品理解勾选，**并在 Description 中主动声明衍生关系**，不要等维护者来问。

---

## 表单

表单地址（短字段已预填，下拉框 8 个全部写进 URL，避免被清成「无」）：

https://github.com/chthollyphile/folium-compound/issues/new?template=mod-submission.yml&title=%5B%E6%A8%A1%E7%BB%84%E6%8F%90%E4%BA%A4%5D%20%E5%85%A8%E5%9F%9F%E5%8A%A8%E7%94%BB%E5%AF%BC%E6%BC%94%20all-mode-director&mod-id=all-mode-director&repository=https%3A%2F%2Fgithub.com%2FZhangyx0824%2Ffolia-mod-all-mode-director&ref=v1.0.1&path=all-mode-director&channel=%E6%AD%A3%E5%BC%8F%E5%8F%91%E5%B8%83%20%2F%20Release&category=AI%20%2F%20AI%20tools%20(ai)&license=MIT

预填内容：

| 字段 | 值 |
| --- | --- |
| 标题 | `[模组提交] 全域动画导演 all-mode-director` |
| 模组 id | `all-mode-director` |
| 源码仓库 | `https://github.com/Zhangyx0824/folia-mod-all-mode-director` |
| 版本 | `v1.0.1` |
| 模组目录 | `all-mode-director` |
| 发布渠道 | `正式发布 / Release` |
| 分类 | `AI / AI tools (ai)` |
| 许可证 | `MIT` |

### 打开链接后还要手动做三件事

1. **粘贴「模组说明」**（下面第一段代码块）——URL 放不下长文本，表单里这一栏是空的；
2. **粘贴「权限说明」**（第二个代码块）；
3. **把一张 Folia 运行截图拖进「运行截图」框**（必须是 GitHub 附件，外部图片链接不算，空着检查不通过），然后勾选三项确认、提交。

---

## 模组说明 / Description（复制粘贴）

```
一个「AI 动画导演」模组：统一调度播放器里所有歌词动画模式，包括你从模组市场安装的第三方模组提供的模式。

默认情况下 AI 只认得官方收录的那几个模式，装了「花笺」「巨幕」「黑胶唱片」「多巴胺」「动感波光」这类模组后，它们的模式会被当成「其他模式」——只有 id 和名字，AI 无从比较，等于白装。本模组把候选范围换成宿主实时的模式列表（folium.visualizer.listModes()）：自带的 18 个模式与所有模组模式一视同仁地参与打分和决策，新装的模组不需要改代码、不需要设置，装上就进候选。

工作方式：先让 AI 读懂整首歌的情绪、意象和起伏（一次调用，按歌曲 id 缓存，永久复用），再在本地按模式画像打分收敛出候选，最后由 AI 定下最贴合的模式（以及内置模式的可调参数），只在歌词空隙里切换，不打断句子。常见模组已内置手写画像（黑胶唱片、多巴胺、动感波光、52Hz、MiSide 掉落、花笺、巨幕）；没见过的模式会在第一次遇到时让 AI 写一份画像（一句话画面 + 五轴情绪 + 能量区间 + 适合/不适合 + 意象词）并记住，之后不再花钱；也可以在面板里点「让 AI 重新认识这些模式」重写。没被描述过的模式走中性骨架（带 0.12 惩罚），保证能被选到但不会抢赢已收录的模式。

已知边界：AI 能拿到的线索只有模式 id、宿主 label、来自哪个模组（模组的 tuning 恒为空，所以模组模式只选模式、不写参数）。模组作者起了说得通的名字，画像基本可用；叫 Stage / Aurora / Viz1 这种只能写保守描述，此时最有效的办法是先让它选一次或手动换一次（会进口味学习）。

其他能力与原上游一致：记住每首歌的选择、提前准备队列里的下一首、配合 Folia 的智能动感安排鼓点效果、从手动修改和 👍 / 👎 学口味；支持任何兼容 OpenAI 接口的服务（OpenAI、DeepSeek、通义千问、智谱、Kimi、豆包、硅基流动、OpenRouter、Gemini，或本机 Ollama / LM Studio）；用量实时可见。另有一项迁移辅助：面板里的「同步旧模组的偏好」可以选中旧模组的数据文件（mod-data.json），把已经算过的歌曲简报 / 模式选择只补缺地合并进来——有决策的歌以后 0 次调用，有简报的歌省掉一半调用。

来源声明：本模组是衍生作品，基于 wittyfunn 的「AI 歌词动画导演 Plus」（lyric-ai-director-plus 1.1.0），而后者又基于 duoduo1232/lyric-ai-director，两者均为 MIT 许可。本版（id: all-mode-director，作者 pomepii）的改动集中在模式覆盖范围与未知模式的画像机制；LICENSE 保留了上游全部版权声明。

本版 1.0.1 修了三处实测问题：① 等歌词空隙的判定过严（要求句间 ≥1.5 秒静音），导致面板整首停在「等歌词空隙」，现改为以行边界判定并加 8 秒兜底；② 播放器页签的 ctx 没有 `every`，挂载时抛错，现加回退定时器并只在状态变化时重绘（此前每秒重建 DOM 会让点击落在两个节点之间而丢失）；③ 手动换模式后同步等 AI 调参数，期间再点「换成」只会得到「正在决策中」，现在换模式立即生效、调参数转到后台。
```

## 权限说明 / Permissions（复制粘贴）

```
mod.json 声明 5 项，逐条说明：

- filesystem.data：在宿主分配的模组数据目录（mods-data/all-mode-director/）读写 mod-data.json，用来缓存歌曲简报、模式选择、口味与模式画像，避免重复调用付费接口。只读写本模组自己的目录，不触及其他模组或用户文件。
- net.fetch：向用户自己在设置里配置的 AI 接口（OpenAI 兼容的 base URL）发请求，拿回动画模式选择结果。只连用户填的那个地址，没有内置上报地址；不上传音频、不上传封面，只发歌名、歌手、专辑、歌词文本和候选模式名。
- visualizer.mode：读取宿主动画模式列表并切换当前模式（folium.visualizer.listModes / setMode）。这是本模组的核心功能。
- visualizer.tuning：给内置模式写可调参数（音量/速度一类）。模组模式的 tuning 由宿主固定为空，本模组对它们只选模式、不写参数。
- visualizer.beatEffects：在 Folia 智能动感开启时一并安排鼓点效果，与模式选择配套。

未声明 embedOrigins，未使用任何 experimental 接口，不注入全局样式，不触碰宿主 DOM。

用户数据：API 密钥经 folium.secrets 交给宿主 safeStorage 加密保存，模组只拿解密后的内存字符串用于请求头；不收集、不上报任何使用数据；不下载或执行远程代码（无 eval / 无动态 import 远程 URL）。
```

## 确认 / Confirmations

三项全部勾选：

- 我是这个模组的作者，或有权代表作者提交 ——（衍生作品，上游 MIT，已在说明中声明）
- 模组不收集或上传用户数据，也不下载并执行远程代码
- 我了解每个新版本都要经过审查才会签名

---

## 提交后

CI 会回「格式检查通过，请等待维护者审查」并列出将要签名的文件；维护者审查后评论 `/sign <commit>` 即签名收录、发布到模组市场。
14 天内格式检查未通过且没有回应会被自动关闭；要换版本请**编辑原 issue**，不要重复开。
以后发新版用「模组更新」表单（`template=mod-update.yml`），字段只有 mod-id / ref / channel（保持不变）/ category（保持不变）/ changes / confirmations，不需要截图。

## 本地安装

把 `all-mode-director/` 放进 `~/Library/Application Support/Folia/mods/` 后重启 Folia，在 设置 → 模组 里启用「全域动画导演」，再进播放页的设置面板配置 AI 接口。
