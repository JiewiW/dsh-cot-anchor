# dsh-cot-anchor 发行说明

## v0.4.11 — 同步插件更名 dsh-proactive-compaction

### 变更

- 全文把旧名 `billion-context` 更新为 `dsh-proactive-compaction`：发行说明、源码注释与测试断言同步，避免继续引用已更名插件。仅文档与注释变更，无功能改动。

## v0.4.10 — 锚点注入帧改判为 all（当步 CoT 用途）

### 背景

v0.4.9 把锚点 `source.form` 从私有值 `"notice"` 改为 `"protected"`，按“累积结论”
处理。实际职责边界是：锚点只服务于**当步 CoT**，用于抑制模型在该步做过度防御性
验证/自我复查；**长线结论由 derive-watcher 的旅程注入负责**。当步结束后旧锚点
不再参与后续决策，压掉零信息损失。

### 修复

- `buildAnchorContext()` 的 `source.form` 改为 **`"all"`**：不把当步临时锚点
  变成不可压屏障；长线记忆交给 derive-watcher。
- `PLUGIN_SOURCE` 继续只承载身份，不混入注入语义。

### 测试

- `test/injection-form.test.mjs` 锁定锚点 `source.form === "all"`、
  `PLUGIN_SOURCE` 不携带 `form`、全文件 `form` 字面量合法。
- `node --check lib/index.js` 与 `node --test test/injection-form.test.mjs` 通过。

## v0.4.9 — 锚点注入帧对齐 dsh-proactive-compaction `source.form` 规范

### 背景

dsh-proactive-compaction 的注入帧规范（`docs/form-spec.md`）只认 `all` / `latest` /
`protected` 三个值，其余（含缺失）一律按 `protected` 兜底。本插件此前把锚点
`source.form` 写成私有值 `"notice"`：运行时后果虽等同于 `protected`，但语义不
显式，压缩面板也无法区分「没写」与「写了 protected」。

### 修复

- `buildAnchorContext()` 的 `source.form` 由 `"notice"` 改为 **`"protected"`**。
  锚点是累积结论，压掉即永久丢失，`protected` 是准确声明而非保守。
- `PLUGIN_SOURCE` 保持只承载身份（`kind` / `plugin`），不把注入语义混入内部
  LLM refine/analyze 请求的 source。

### 测试

- 新增 `test/injection-form.test.mjs`（node:test）：锁定锚点 `source.form === "protected"`、
  `PLUGIN_SOURCE` 不携带 `form`、全文件 `form` 字面量均在合法三值内。
- `node --check lib/index.js` 通过；`node --test test/injection-form.test.mjs` 3/3 通过。

## v0.4.7 — action-churn 行动提议误触发治理：泛动词收窄

### 背景

真实会话中出现 `COT anchor — 行动提议空转`（action-churn）连续 5 次软切。定位到
`detectActionChurn` 的 `CHURN_ACTION_PHRASES` 词表过宽：`先.{0,6}?(看看|访问|探|查)`
这类正则把「让我先看看工作目录 / 先查一下记忆」等正常思考也算成「行动提议」，
尾窗 3000 字内命中 23 次（阈值 18）即触发。锚点文案断言「全程没有实际工具调用」，
但检测器只数正则、并未检查是否真的有 tool_call——属名不副实的误判。

### 变更

1. **`CHURN_ACTION_PHRASES` 动词表收窄**：六条正则删掉「看看 / 访问 / 探 / 查 / 验证 /
   打开 / 试一下」等泛动词，仅保留 `curl` / `fetch` / `web_fetch` 工具名。
2. **阈值与其它检测器不变**：`CHURN_ACTION_MIN_HITS = 18`、`enableChurn` 开关、
   transition / pseudoTool / repeat / over-long / n-gram 等软切模块均未改动。

### 验证

- 原误触样本按新正则实测命中 23 → 4，低于阈值 18，不再触发。
- `node --check lib/index.js` 通过。
- 两处同步：源码 `lib/index.js` 与 web 生效副本 `node_modules/dsh-cot-anchor/lib/index.js`。

### 兼容性

无设置项变化、无对外接口变化。行为变化仅限 action-churn 判定：普通技术文本中的
「看看 / 查 / 探」不再计入行动提议空转。

## v0.4.8 — 移除「命令执行纪律块」注入（AGENTS.md 节选）

### 背景

插件自 v0.2.1 起把一段「命令执行纪律」文本（源自 `~/.dsh/AGENTS.md` 第 0 节，
八条盲等禁令）注册为运行时上下文快照的固定段，`name = "dsh:cot-anchor-exec-discipline"`、
`order = 20000`，每轮随系统提示词注入一次。这段文本与插件的核心能力（思考锚点提取、
空转识别、软切）无任何耦合，属于把用户本机规则外置进通用插件，跨机器语义不自洽，
且每轮固定占用上下文。本版本将其彻底移除。

### 变更

1. **删除常量 `EXEC_DISCIPLINE_TEXT` 与 `EXEC_DISCIPLINE_CONTEXT_ORDER`**（`lib/index.js`）。
2. **删除 `apply()` 内的 `ctx.inject(["systemPrompt"], …)` 注册块**，插件不再注册任何
   `systemPrompt.context` 段。
3. **删除 `inject` 声明中的 `systemPrompt`**，现为 `const inject = ["webServer"]`。
4. **删除设置项 `enableExecDisciplineBlock`**（「随锚点注入命令执行纪律块」），
   `SETTINGS_SCHEMA` 由 66 项降至 65 项。已落盘的旧设置文件若仍含该键，
   `applyRuntimeSettings` 的已知键过滤会静默丢弃，不报错、不影响启动。
5. **删除测试 `test-discipline-switch.mjs`**（该文件整体只为纪律段开关而存在）；
   `test-apply-smoke.mjs` 改为断言 apply 期间不注册任何上下文段；
   `test-settings-schema.mjs` 的在册明细剔除该键并补齐此前遗漏的 7 个后续新增键。

### 验证

- `node --check lib/index.js` 通过。
- `test-apply-smoke.mjs` 全部断言通过（含「apply 期间未注册任何运行时上下文段」）。
- `test-settings-schema.mjs` 全部断言通过（65 键逐键明细与 schema 双向相等）。
- 全仓 31 个测试脚本逐个运行；`test-budget-class` / `test-kernel-budget` /
  `test-softcut-budget` / `test-prestep-reflow` / `test/external-softcut` 五个文件失败，
  经 `git stash` 前后对比确认失败原因与失败条数完全一致（内核软切补丁为旧版
  `decideSoftCutBudget` 而测试期望新版 `createSoftCutBudget`；`external-softcut`
  引用本机不存在的 `dsh-derive-watcher/lib/stall.js`），属既有环境前置，非本次改动引入。

### 兼容性

无对外接口变化（推理锚点仍以 `user` 消息注入，`cotAnchor.requestSoftCut` 服务不变）。
**行为变化**：不再向上下文注入命令执行纪律段，每轮系统提示词少一段固定文本。
设置页「锚点内容」分组少一个开关。旧设置文件中的 `enableExecDisciplineBlock` 被忽略。

### 安装

```bash
dsh plugin --profile <你的profile> add github:JiewiW/dsh-cot-anchor#v0.4.8
```

## v0.4.6 — churn 判定修复：shadow 语义归位，误杀率从 57% 降到 0.1%

### 背景

真实会话量化评测（985 条 assistant 消息）显示，churn 检测的生产配置命中率 57.46%，
其中绝大多数随后紧跟正常工具调用，属误杀。定位到四个缺陷：
`learnedPatternsFor` / `learnedThresholdShift` 只检查 `enabled` 不看 `mode`，使 shadow 模式的
−16 阈值位移和 46 条 shadow 字面量照样生效，`effectiveChurnMinHits` 实际为 2；
基础词表的裸 `let me` 占全部命中的 72%，平均 2.56 次/3000 字，阈值 18 仅为均值的 5.1 倍；
trace 快照记基础值 18、判定用 2，任何基于 trace 的复算都算错；
检查点级命中率与消息级相差 2.7 倍，trace 未标口径。

### 变更

1. **shadow 退出判定**：`learnedPatternsFor` / `learnedThresholdShift` 增加 `mode !== "shadow"` 过滤。
   生产阈值回到 18，参与判定的 learned literal 从 56 条降到 10 条（已 promote 的 active）。
2. **shadow 计数解耦**：`noteChurnShadowHits` 从「churn 命中且 learned-only」分支移到 handler 顶部无条件执行。
   若不改这一处，第 1 项修复后 shadow 计数将永不增长，promote 前"本会切 N 次"的依据失效。
3. **`let me` 收窄**：由 `/\blet me\b/gi` 改为重启语境白名单（reconsider / re-read / organize my response /
   start by / try again 等）。正常推进动作的 "Let me check/read/write/note" 不再计数。
4. **trace 自足复算**：`softCutThresholds.churnMinHits` 改用 `effectiveChurnMinHits()`，
   补 `churnPhraseCount` / `learnedShadowRounds`；`scanDetector` 的 values 加 `granularity: "checkpoint"`。
   判定逻辑本身不因口径标注改变。

### 验证

- 出厂命中 23 → 1 条（2.34% → 0.1%），生产命中 566 → 1 条（57.46% → 0.1%），学习层净增 543 → 0。
- `let me` 命中 2526 → 211 次（2.56 → 0.21 次/3000 字），词表合计泄漏 3.56 → 1.21 次/3000 字；
  阈值与均值之比 5.1 → 14.9 倍。peak ≥16 共 8 条，恰好 18 的只有 1 条，阈值 18 保留。
- 滑窗峰值法与严格逐检查点法两种口径结论一致。
- `test-churn` 8/8、`test-harvest-overlay` 33/33、`test-incident-replay`、`eval/cot-anchor/selftest` 26/26 通过。
  A6 事故回放基线重定义：脱敏片段独立不触发，持续失控仍触发 churn。
- `node --check lib/index.js` 通过。

### 兼容性

无设置项变化、无对外接口变化。行为变化集中在 churn 判定：shadow 学习模式不再影响判定
（符合设计契约），正常英文推理中的 `let me` 不再触发空转。已 promote 的 active 模式行为不变。

## v0.4.5 — 数字哨兵大小写修复：带数字标识符不再被劈成假英文词（n-gram 误切治理）

### 背景

线上会话（session-f72141c6）在核对 MATLAB 列名映射时被连续软切 5 次（turn4/step15、turn4/step16、turn5/step4、turn5/step5、turn5/step7），全部由 `ngram-loop` 命中触发，命中的都是同一个 gram `mins accy mins accyr`。原文只是逐条核对 `mins1_accY → mins1AccY_r32` 这类列名映射，属正常推进，不构成语义循环。

根因在归一化层：`normalizeForNGram` 先把数字替换为大写哨兵 `"DIGIT"`、再粘合 `[-_/\\]`，而词轨取词正则是 `[a-z]{2,}`（只认小写）。于是 `mins1_accY` → `minsDIGIT_accy` → 粘合 → `minsDIGITaccy`，大写哨兵把标识符**从中间劈成** `mins` / `accy` 两个「英文词」。5 行结构相同的映射行把碎片凑成 4-gram，同时满足 count≥5、上下文稳定性 100%、覆盖率 16.8% 三项守卫，被判定为语义循环。

### 变更

1. **数字哨兵改为小写 `digit`**（`lib/index.js` `normalizeForNGram`）：哨兵与周围字母连成单个原子 token（`minsdigitaccy`），标识符不再被切碎，4 词 gram 无法在单行内成形。这正是该函数原有注释「标识符必须保持原子 token」的本来意图——大写哨兵把它破坏了。
2. **测试装载器修复**：`test/test-ngram-word.mjs` 引用了已重命名的 `computeWordBigramFingerprint`（实现第三轮起为 `computeWordGramFingerprint`），导致该文件此前 10/10 全红；同步修正 B/G 用例停留在 bigram 时代的陈旧断言。
3. **新增回归测试** `test/test-ngram-identifier.mjs`（8 用例）：事故原形、机制断言（哨兵不劈开标识符）、三类自造清单样例（文件路径/函数名对照/参数表）、带数字真循环、中文真循环、标识符密集非循环边界。

### 验证

- 真实事故 5 段被切推理逐段回放：**5/5 误切全部消除**（改前命中、改后未命中）。
- 真循环不回归：英文措辞漂移循环、中文整句循环、带数字句子骨架循环、中英混合循环，判定全部与改动前一致。
- `test/test-ngram-word.mjs` 10/10 通过；`test/test-ngram-identifier.mjs` 8/8 通过；`node --check lib/index.js` 通过。
- `test/external-softcut.test.mjs` 的 2 处失败为 `externalSoftCut` 默认值断言的既有问题（git HEAD 原版同样失败且为 3 处），与本次改动无关。

### 兼容性

无设置项变化、无对外接口变化。归一化结果中数字占位由 `DIGIT` 变为 `digit`，仅影响内部 n-gram 指纹计算，不进入任何用户可见输出。

## v0.3.0 — 锚点去重接线 + 转折判定三层加固（误抓推理草稿治理）

### 背景

线上实例出现一类异常注入：模型推理草稿里引用的样句（如审计报告正文中的「现在写正式报告。」）被转折句检测器当成阶段边界宣告，整段工作草稿被软切、草稿里的「因此……」句被摘成锚点注入；同一锚点随后反复注入同一会话。定位到四个结构性缺陷：锚点去重逻辑从未接线（定义了哈希表与判定函数但无调用点）、间距守卫在结论开启词缺失时 fail-open、分句正则无引号感知、转折词表过宽（裸「现在」即命中）且已注入锚点文本会参与下一轮判定形成自反馈环。

### 变更

1. **锚点去重接线（P0）**：转折判定分支在切断前按会话查询已注入锚点内容哈希，命中即**放弃本次切断**并发射去重事件 `cot-anchor/anchor-dedup-skipped`（此前该事件与查询/记录函数均已定义但零调用点）。点文本同步记入按会话隔离的剥离表。
2. **间距守卫 fail-closed（P0）**：「结论-转折间距」守卫在间距不可计算（结论开启词缺失或超出尾部窗口）时由放行改为拒绝软切。
3. **切句引号感知（P1）**：`splitSentences` 先遮蔽引号对内句读（私用区占位符）再切分、切后还原，引号内的句号不再产生以「因此/现在」开头的伪结论句；句文本本身不变。
4. **转折词表收紧（P1）**：中文转折触发词后必须跟随执行动词（写/改/删/生成/落地/替换/调用/跑/更新/修复/输出/创建/执行/开始等约 80 个，不含讨论/回顾类）；英文对应 `(now|next|then) … (i will|let me|…) <verb>` 形态；过渡桥接窗收窄。状态陈述句（"Now I have the full chain."）不再命中。
5. **已注入锚点剥离（P1）**：转折判定的四个检测调用（转折扫描、结论开启词、间距守卫、结论提取）改用剥离副本——先把本会话已注入锚点文本从检测文本中移除，再跑判定；逐字节重复检测与打转检测仍读原文，不受影响。

### 验证

`node --check lib/index.js` 通过；仓库既有测试逐个运行退出码 0；新增专项验证（E2E 场景 6/6：长锚点首切通过 / 同会话回声放弃切断 / 同回声新会话照切 / 短锚点首切通过 / 同文再现触发去重事件 / 同短锚点新会话照切；间距守卫 fail-closed 1/1；引号遮蔽 5/5；转折词表正误例 18/18）。

### 兼容性

对外注入接口与既有设置项不变，无新增设置项；`softCutGapThreshold` 语义在结论开启词缺失时收紧。锚点重复时行为由「切断并重复注入」变为「放弃切断并记录事件」，对使用者表现为更少的误切断与更少的重复锚点。

### 安装

```bash
dsh plugin --profile <你的profile> add github:JiewiW/dsh-cot-anchor#v0.3.0
```

## v0.2.4 — 软切误判治理：结论-转折间距守卫 + cutClass 分类预算接线

### 变更

1. **「结论-转折最大间距」守卫（新增设置 `softCutGapThreshold`，默认 80）**：转折句判定链新增一级守卫——在尾部扫描窗口内取最后一个 Tier-1 结论开启词（"所以"等）与最后一个转折宣告（"接下来"等）的字符距离，超过阈值即判定为「子阶段小结论 + 后续分析 + 转折宣告」的经典误判形态，**拒绝软切**。此前"所以 X 是根因"这类中途小结论会让"所以"与"接下来"各自命中检测器、软切落在整个子阶段中间，白白切断一段正常分析。
2. **cutClass 分类预算接线补全**：`apply()` 内全部切断返回点补齐 `cutClass` 字段（此前只返回 `budgetClass`，内核 `softCutBudgetKey` 只消费 `cutClass`，导致所有命中恒按启发式归类，字节级确证的 `confirmed-repeat` 也被 6 次/回合的启发式额度耗尽抑制——实测出现过单回合 328 次 `budget-exhausted`）。分类：外部干预分支 `heuristic`、伪工具文本分支 `pseudoTool`（对应内核 BUDGET_PSEUDO_TOOL=3 桶）、repeat/numberRunaway 分支 `confirmed-repeat`（对应内核 BUDGET_CONFIRMED_REPEAT=20 桶）、churn/transition 分支 `heuristic`。
3. **README 设置表同步**：新增「结论-转折最大间距」设置行与说明。

### 验证

`node --check lib/index.js` 通过；`test-budget-class.mjs` 五个切断返回点各补 `cutClass` 断言。已知环境前置：`test-kernel-budget.mjs` 等 5 个测试期望内核软切补丁的**新版**（含 `createSoftCutBudget`/`SOFT_CUT_LIMITS`），本机内核当前仍是旧版补丁（`decideSoftCutBudget`/`BUDGET_*`），该组测试在 v0.2.3 时代基线即失败，与本次改动无关；内核补丁升级由 `tools/apply-softcut-port.mjs` 新版另行处理。

### 兼容性

对外注入接口与既有设置项不变；新增设置 `softCutGapThreshold`（默认 80，范围 0–400）仅在开启转折句判定时生效。旧版设置文件无此键时回落默认值。

### 安装

```bash
dsh plugin --profile <你的profile> add github:JiewiW/dsh-cot-anchor#v0.2.4
```

## v0.2.2 — 合并两条演进线（空转治理整改 + 命令执行纪律快照化），统一发布

### 背景

仓库存在两条独立演进线：一条以「空转治理整改（FIX-02/03/04/08/09）」为主（曾以标签 v0.2.1 单独发布），另一条以「命令执行纪律改走运行时上下文快照」为主。本版本将两条线合并为 0.2.2 统一发布，避免同一版本号（v0.2.1）对应两套互不相容的内容。

### 变更

1. **命令执行纪律快照化（沿用 v0.2.1 计划）**：取消 `tools/post-execute` 中随锚点单独注入的纪律块（`source.summary = cot-anchor: exec-discipline`），改为在 `apply()` 内经 `ctx.inject(['systemPrompt'])` 注册为运行时上下文快照固定段：`name = "dsh:cot-anchor-exec-discipline"`、`order = 20000`，位于 auto-memory 记忆规则段之后、dsh-naonao 用户唠叨段之前。文本提为模块级常量 `EXEC_DISCIPLINE_TEXT`，每轮恒定一次、不再按工具调用堆叠、稳定前缀利于 KV 缓存。
2. **保留 FIX-09 纪律块开关并门控快照段**（合并调和）：`enableExecDisciplineBlock`（默认开）从 post-execute 注入迁移到快照段——开关开时 `text()` 返回纪律全文，关时返回空串（内核装配遇空文本即省略该段）。两线语义都被保留。
3. **空转治理整改（FIX-02/03/04/08/09）**：打转识别与伪工具调用治理，含数字流检测 `detectNumberRunaway`、`splitSentences` 切句换行边界、`test-d4-d6-guards` 等新增测试与 `tools/apply-softcut-port.mjs` 软切移植工具。

### 验证

`node --check lib/index.js` 通过；仓库全部 **31** 个测试文件逐个运行退出码 0。其中 `test-discipline-switch.mjs` 重写为断言快照段注册（name/order/text）+ 开关门控行为，锁定文案与开关语义；`test-prestep-reflow.mjs`、`test-apply-smoke.mjs`、`test-budget-class.mjs` 的 mock ctx 均已补 `inject(['systemPrompt'], …)` 桩。

### 兼容性

对外注入接口不变（推理锚点仍以 `user` 消息注入）。纪律段注入渠道从工具执行路径迁移到运行时上下文快照。`enableExecDisciplineBlock` 设置项语义保留（默认开）。

### 安装

```bash
dsh plugin add github:JiewiW/dsh-cot-anchor#v0.2.2
```

## 未发布（文档补充）

- **切句换行边界说明（`splitSentences`，lib/index.js:538-543）**：切句前先把连续换行 `/\n+/` 折叠为单个空格，换行本身不构成句子边界；仅句末标点（`。！？!?` 后随空白，英文句点后随空白/文末且非省略号、非小数）才切分，列表序号形态不切。
- **数字流检测形态说明（`detectNumberRunaway`，lib/index.js:1144-1189）**：纯函数，入文不足 800 字返回 null；以 `/\b\d{1,4}\b/g` 枚举整数 token，相邻间距 ≤8 且中间无字母/汉字归入同一串，串跨度 ≥500、数字占比 ≥0.5、非递减相邻对占比 ≥0.55 三项同时满足才命中，返回 `{chars, digitRatio, increaseRatio, trimTo}`，阈值由 `numberRun*` 设置键绑定。

## v0.2.1 — 命令执行纪律改走运行时上下文快照（不再随工具单独注入）

### 变更

1. **取消命令执行纪律的单独注入**：v0.2.1 之前，纪律文本随每次工具执行后的推理锚点一起、以一条独立的 `user` 通知（`source.summary = cot-anchor: exec-discipline`）注入，只在锚点实际注入的那一次同行携带。现在改为在 `apply()` 内经 `ctx.inject(['systemPrompt'])` 把纪律注册为**运行时上下文快照（"Current runtime context…"）的一个固定段**：`name = "dsh:cot-anchor-exec-discipline"`、`order = 20000`，位于 auto-memory 记忆规则段（order 10000/10001）之后、dsh-naonao 用户唠叨段（order 100000）之前，与用户请求同一条消息。每轮恒定出现一次、不再按工具调用次数堆叠，且作为稳定前缀段利于 KV 缓存命中。
2. **纪律文本提为模块级常量 `EXEC_DISCIPLINE_TEXT`**（与 `~/.dsh/AGENTS.md` 第 0 节同源，全文 8 条，逐字复用旧版注入文本，无内容改写）。
3. **移除 `tools/post-execute` 处理器中遗留的纪律上下文构造与两处 `additionalContexts` 前置拼接**：现在该处理器只负责推理锚点，纪律注入点彻底从工具执行路径剥离。
4. **补丁脚本废弃**：`patch-cot-anchor-exec-discipline.ps1` 不再需要、也不会再被发布；重写为幂等检测脚本，检测到插件内置纪律段（`EXEC_DISCIPLINE_TEXT` / `dsh:cot-anchor-exec-discipline`）即提示已内置并退出。

### 验证

`node --check lib/index.js` 通过；仓库全部 **27** 个测试文件逐个运行退出码 0。`test-apply-smoke.mjs` 新增三条断言，锁定纪律段已注册为 `systemPrompt.context`、`order === 20000`、`text()` 返回非空常量；`test-budget-class.mjs` 与 `test-apply-smoke.mjs` 的 mock ctx 补上 `inject(['systemPrompt'], …)` 桩以支持新注入路径。

### 兼容性

对外注入接口不变（推理锚点仍以 `user` 消息注入）；仅纪律段的注入渠道从工具执行路径迁移到运行时上下文快照。无新增设置项。旧版（≤0.2.0）的纪律随锚点注入行为由新版固定段取代，无需迁移步骤。

### 安装

```sh
dsh plugin --profile <你的profile> add github:JiewiW/dsh-cot-anchor#v0.2.1
# 或
gh release download v0.2.1 --repo JiewiW/dsh-cot-anchor
dsh plugin --profile <你的profile> add ./dsh-cot-anchor-0.2.1.tgz
```

## v0.2.0 — 内核移植段重做：三类有界预算 + 伪调用超限硬中止 + 事故语料回归

### 变更（相对 0.1.6 为重做，旧 API 废弃）

1. **内核移植段重做（缺陷 1 主修复）**：移植常量改为三类有界预算 `HEURISTIC_CUT_MAX=6` / `CONFIRMED_REPEAT_CUT_MAX=20` / `CONFIRMED_PSEUDO_CUT_MAX=3`（汇总对象 `SOFT_CUT_LIMITS`），turn 重置点 `softCutBudget: createSoftCutBudget()`，裁决纯函数 `decideSoftCut(budget, decision, limits)` 三分支——未达上限 `cut`、该类达上限 `reject`（静默忽略）、`confirmed-pseudo` 达上限 `hard-abort`（内核向会话发 `agent/error`，错误消息固定 `cot-anchor-budget-pseudo-abort`，中止当前 turn）。**删除 waterfall 前的廉价总闸**：配额耗尽后每个 32 字符检查点仍必达插件检测器，"检测器被询问"与"采纳与否"解耦——这是 2026-10-07 事故（6 次 churn 耗尽配额后 78,586 字符字节级复读无拦截）的直接针对性修复。决策字段 `cutClass` 更名 `budgetClass`（wire 枚举 `heuristic` / `confirmed-repeat` / `confirmed-pseudo`，缺省或未知按 heuristic）；waterfall payload 新增 `budgets` 三类快照供观测。
2. **churn 升级与 turn 边界归零**：同 session 同 turn 第 2 次起追加升级文案（「本 turn 第 N 次空转，下一步必须是一次真实工具调用或最终结论，禁止继续分析。」），第 6 次起追加预算边界说明；计数键改为按 session 的有界 Map（LRU 32），turn 归零双路径（`assistant/message` 观察者 + 决策 `payload.turn` 就地推进）。
3. **ToolArgsError 续步兜底强化**：post-execute 错误分支前移到 `enableToolInject` 总开关与结论抽取之前（不受总开关抑制）；错误识别兼容顶层与 info 层的 `ToolArgsError` / `INVALID_ARGS`；缺失参数名三源去重抽取（violations 引号字段 / `missing required property` 文本 / 错误消息引号字段），全空退化通用句式。
4. **事故语料回归（新增）**：2026-10-07 事故三段语料脱敏入库 `test/fixtures/incident-20261007-{normal,repeat,transition}.txt`，`test-incident-replay.mjs` 以插件真实检测器按 32 字符节奏回放：A1+A3 拼接首次 confirmed-repeat 于 19,392 字符（period=35、count=5）、A3 单独于 4,576 字符、A6 首个 cut 为 churn(heuristic) 于 2,208 字符且 confirmed 类零命中、A1 正常段零误伤；阈值分档（<2 永不 / 2–11 需 30 次 / 12–95 需 5 次 / ≥96 需 2 次）一并锁死。

### 升级后必须重跑内核移植脚本（重要）

0.1.6 的旧移植段与本版锚点不兼容，直接应用会零写入退出。**先回滚再应用**：

```sh
node tools/apply-softcut-port.mjs --revert   # 回滚旧移植
node tools/apply-softcut-port.mjs            # 应用新移植
node tools/apply-softcut-port.mjs --check    # 确认「已应用」
```

从干净内核（从未应用过移植）直接运行第二条命令即可。脚本幂等、锚点失配会零写入退出；详见 docs/softcut-kernel-port.md「从旧版移植升级」。

### 验证

`node --check lib/index.js` 与补丁后内核均通过；仓库全部 **27** 个测试文件逐个运行退出码 0，其中 test-softcut-budget.mjs（内核预算纯函数时序，27 条）、test-kernel-budget.mjs（移植段源码契约 + 旧 API 零残留守卫，27 条）、test-budget-class.mjs（budgetClass 归类 + churn 升级 + ToolArgsError 兜底，35 条）、test-incident-replay.mjs（事故语料回放 + 阈值分档，29 条）。移植后内核 82,465 字节、region 标记 `DSH-SOFT-CUT-PORT`，hard-abort 固定序列（emit → abort → break）顺序断言通过。检测阈值（REPEAT_MIN_PERIOD=12、REPEAT_MIN_COUNT_SHORT=5、REPEAT_ULTRA_SHORT_MIN_COUNT=30、CHURN_MIN_HITS=18）保持冻结未动。

### 兼容性

0.1.0–0.1.5 插件决策缺 `budgetClass` 字段，内核按 heuristic 归类；0.1.6 的旧移植段与本版不兼容（须先 `--revert`，见上）。无新增设置项，对外注入接口向后兼容。

### 安装

```sh
dsh plugin --profile <你的profile> add github:JiewiW/dsh-cot-anchor#v0.2.0
# 或
gh release download v0.2.0 --repo JiewiW/dsh-cot-anchor
dsh plugin --profile <你的profile> add ./dsh-cot-anchor-0.2.0.tgz
```

## v0.1.6 — 分类软切预算 + 工具参数错误续步兜底 + churn 锚点升级 + MiniMax 伪工具方言

### 修复

1. **软切预算按 cutClass 分类（缺陷 1）**：旧内核用单一闸 `MAX_SOFT_CUTS_PER_TURN=6`，不区分触发类型——字节级确证的复读（repeat）与有误报面的启发式打转（churn/transition）共用 6 次额度，话多但健康的 turn 里启发式触发几次就把确证复读的额度挤光，导致真正的 token 级复读不被截停。现改为三类独立计数：`confirmed-repeat`（repeat/numberRunaway，字节级）20 次/turn、`heuristic`（churn/transition）6 次/turn、`pseudoTool`（伪工具文本）3 次/turn，waterfall 前另有 total≥29 的廉价总闸。某类超限后该类决策被**静默忽略**（流继续，不 abort、不裁尾、不注入），不做硬 abort。
2. **工具参数校验错误续步兜底（缺陷 4）**：模型因 `ToolArgsError`（INVALID_ARGS）导致工具未执行时，即使上一段 reasoning 很短，也强制注入四要素恢复锚点——上一次调用未被执行、缺失/非法的具体参数名（从 violations 或错误信息引号字段提取，取不到时给"必填参数不合法"兜底，不编造）、按参数 schema 修正后只重发一次、禁止把工具调用写成文本标签。正常工具结果不触发。
3. **churn 锚点二次升级（缺陷 3）**：同一会话同一 turn 内第 2 次起命中语义打转时，在原锚点后追加更强硬的升级指令（要求下一步必须且只能是一次合法工具调用）；跨 turn 计数重置。计数只统计真正返回的 cut 决策，影子期 null 不计。
4. **MiniMax 家族裸 invoke 伪工具方言识别（缺陷 5）**：新增"裸 `<invoke name=…>` + name 子标签"方言（不带 antml 前缀、标签间可夹一个提供商边界噪声单元）。命中式保持先 strong 后 weak 与 hasCloser 前置门：支路一为"有包裹三信号"，支路二为"无包裹且完整 invoke 块 ≥2"；**不**退化为"单块即命中"的宽规则（60 字无包裹教程式完整示例仍判不命中）。真实事故样本在第 160 字符（剥噪口径 96）即被截停。

### 升级后必须重跑内核移植脚本（重要）

本次预算分类改动了内核移植段（`tools/apply-softcut-port.mjs` 的 A/B/C2 三处产物）。升级本插件后，**必须重新执行一次移植**，否则补丁后内核仍是旧的单闸 6 次逻辑：

```sh
node tools/apply-softcut-port.mjs --revert   # 先回滚旧移植
node tools/apply-softcut-port.mjs            # 再应用新移植
node tools/apply-softcut-port.mjs --check    # 确认「已应用」
```

脚本幂等、锚点失配会零写入退出；回滚用 `--revert`。详见 docs/incident-20261007-softcut-budget-exhaustion.md。

### 验证

`node --check lib/index.js` 与补丁后内核 `lib/index.js` 均通过；仓库全部 25 个测试文件通过，其中新增 test-budget-class.mjs（cutClass 四分类 + 续步兜底 + churn 升级，26 条）、test-kernel-budget.mjs（内核预算纯函数时序，含 10 项分类判定 + 3 项总闸）、test-pseudotool-minimax.mjs（MiniMax 方言 18 条，含 410 字节真实夹具的 sha256/160/96 锁死）。回滚→未应用→再应用→已应用闭环复验通过。无新增设置项、对外注入接口向后兼容；cutClass 缺省的旧内核按 heuristic 处理，0.1.0–0.1.5 可直接升级（但须按上方重跑移植脚本）。

### 安装

```sh
dsh plugin --profile <你的profile> add github:JiewiW/dsh-cot-anchor#v0.1.6
# 或
gh release download v0.1.6 --repo JiewiW/dsh-cot-anchor
dsh plugin --profile <你的profile> add ./dsh-cot-anchor-0.1.6.tgz
```

## v0.1.5 — 结论抽取过滤空话语句 + 能力边界文档

### 修复（结论抽取质量）

- 结论抽取器此前会把**无事实命题的话语标记句**当成"已确立结论"回灌：模型空转时的 "Actually, wait."、"Hmm."、"其实，等等。" 等纯标记句，以及 "the decisive route: ask the user…" 这类下一步路线宣告，可能出现在注入锚点里，反而强化打转。
- v0.1.5 在结论入池前新增两道过滤，均只作用于**抽取器选句**，不改动、不删除模型的思考文本：
  - **纯话语标记句**：剥掉 Actually / wait / Hmm / hold on / 让我重新 等标记后，剩余字母数字不足 6 个字符的句子不入选；
  - **路线意图宣告句**：`decisive route/move/step`、`route: ask/use/check/…` 等动作宣告不入选。
- 标记词**领起但带事实命题**的句子不受影响（如 "Wait, the kernel never marks in verbose mode." 仍正常入选）——Wait / Actually / Hmm 在推理链中承担结构控制作用，本版本不压制它们本身。
- 无新增设置项；过滤为固定行为，默认开启。

### 文档

- README 新增「能力边界：它治不了什么（含实测反例）」：明确两类机制均为单步边界内机制，不治跨步骤折返跑；附"插件全程在场、软切实际触发 4 次仍未约束住"的实测数据（N=1，含会话日志自复算口径）。
- README「锚点内容」更新为 v0.1.5 的过滤行为说明。
- docs/softcut-kernel-port.md 补「移植后的一次实测确认」：0.2.0 系列已移植内核上软切链路真实工作的取证特征（含按消息 id 去重的计数口径）。
- lib/index.js 头注释澄清："上游已移除 soft-cut"仅适用未打补丁的官方内核，移植后以 probe 结果为准。

### 验证

`node --check lib/index.js` 通过；仓库全部 22 个测试文件通过，其中 test-extract.mjs 新增 5 条用例（纯英文标记句、纯中文标记句、路线意图宣告各 1 条负例，标记词+事实命题、Wait 领起自我修正各 1 条正例）。无设置项、对外接口变化，0.1.0–0.1.4 可直接升级。

### 安装

```sh
dsh plugin --profile <你的profile> add github:JiewiW/dsh-cot-anchor#v0.1.5
# 或
gh release download v0.1.5 --repo JiewiW/dsh-cot-anchor
dsh plugin --profile <你的profile> add ./dsh-cot-anchor-0.1.5.tgz
```

## v0.1.4 — 命令执行纪律注入文案对齐

**更新**（仅注入文本，无设置项、接口或注入时机变化）：
- ②「增长型标量」补第 5 项：已下载量是否增加。
- ③ 僵死终止补充禁令：必须用精确 PID 中断，禁止按命令名通配批量杀，避免误伤并行进程。

**验证**：`node --check lib/index.js` 通过；仓库全部 22 个测试文件通过。0.1.0–0.1.3 可直接升级。

**安装**：

```sh
dsh plugin --profile <你的profile> add github:JiewiW/dsh-cot-anchor#v0.1.4
# 或
gh release download v0.1.4 --repo JiewiW/dsh-cot-anchor
dsh plugin --profile <你的profile> add ./dsh-cot-anchor-0.1.4.tgz
```

## 更正 — v0.1.1「纪律常量前置命中前缀缓存」论断撤回

v0.1.1 声称把纪律常量排到注入数组最前可命中 KV 前缀缓存。经核对宿主注入链路，该论断不成立：插件注入全程以 `surfaceOp: "append"` 在会话日志尾部追加 `user/message`，不改写已有节点；前缀缓存按 token 位置匹配，固定文本出现在新位置时无法复用旧位置的 KV。顺序 `[纪律, 锚点]` 与 `[锚点, 纪律]` 在缓存行为上等价，v0.1.1 的顺序调整不产生缓存收益。

保留该顺序仅为注入内容排列的一致性，与成本无关。真正控制成本的是纪律块与锚点共用的推理指纹去重闸门：注入频率等于指纹变化频率，两者 1:1 成对出现。v0.1.1 表格中的体积占比数据不受影响，但其中「具备缓存命中条件」的结论作废；README 成本表的未命中占比口径已更正为约 5.6%（21,436 / 379,969，每个注入块在其首现请求上未命中一次）。

## v0.1.3 — 更正缓存论断与成本口径

**文档更正**：
- README 成本章节撤回"常量前置命中前缀缓存"的因果表述，改为说明尾部追加注入不打穿前缀缓存、每个注入块首现未命中一次的真实机制；纪律与锚点的顺序仅为排列一致性。
- 成本表未命中占比口径更正：注入块首现带来的未命中输入为全部注入量 21,436 token，占会话未命中输入约 5.6%（原 1.12% 只计了动态锚点，口径错误）；删除低估的"占缓存读取 0.20%"行。
- 代码注释同步更正，不再声称顺序影响缓存。

**验证**：`node --check lib/index.js` 通过；仓库全部 22 个测试文件通过。无设置项、对外接口与注入行为变化，0.1.0–0.1.2 可直接升级。

**安装**：

```sh
dsh plugin --profile <你的profile> add github:JiewiW/dsh-cot-anchor#v0.1.3
# 或
gh release download v0.1.3 --repo JiewiW/dsh-cot-anchor
dsh plugin --profile <你的profile> add ./dsh-cot-anchor-0.1.3.tgz
```

## v0.1.2 — 成本实测补充与注入文本优化

**更新**：
- 命令执行纪律的注入文本改为通用行为表述（长任务按固定短间隔轮询等待），不再引用特定脚本路径。
- README「成本」章节新增「实测成本占比」小节——95 次助手请求、约 924 万 token 的真实长会话上，注入新增估算 21,436 token（占全会话约 0.23%），其中固定纪律文本 80.2%、动态锚点 19.8%；附基于会话日志 `source.summary` 与 `usage` 字段的自复算口径。
- 测试样例文本与代码注释做了通用化整理，测试句式与断言语义不变。

**验证**：`node --check lib/index.js` 通过；仓库全部 22 个测试文件通过。无设置项、对外接口变化，0.1.0/0.1.1 可直接升级。

**安装**：

```sh
dsh plugin --profile <你的profile> add github:JiewiW/dsh-cot-anchor#v0.1.2
# 或
gh release download v0.1.2 --repo JiewiW/dsh-cot-anchor
dsh plugin --profile <你的profile> add ./dsh-cot-anchor-0.1.2.tgz
```

## v0.1.1 — 纪律常量前置，命中 KV 前缀缓存

**变化**：工具结果后的注入顺序由 `[锚点, 纪律]` 调整为 `[纪律, 锚点]`（`tools/post-execute` 的两条返回路径同步修改，插件其余注入点均为单上下文，不涉及顺序）。无设置项、对外接口与默认行为变化，0.1.0 可直接升级。

**原因**：纪律文本与推理锚点共用同一推理指纹去重闸门，两者恒为 1:1 成对注入；顺序调整仅为排列一致性，不改变缓存行为（该论断已于后续版本更正，见上方「更正」小节）。

**实测佐证**（字符估算口径，非 tokenizer 实测；任何人可在自己的 DSH 会话日志上按同口径复算：逐条统计 `user/message` 中 `source.summary` 为 `cot-anchor: exec-discipline`（常量）与其他 `cot-anchor:*`（变量）的注入文本，并对照各次助手请求 `usage` 中的 `inputTokens` / `cacheReadTokens`）：

| 观测项 | 数值 |
| --- | --- |
| 样本规模 | 95 次助手请求、累计约 924 万 token 的单个长会话 |
| 常量纪律注入 / 变量锚点注入 | 45 条 / 51 条 |
| 单条纪律文本 | 全文固定，523 码点，约 380 token |
| 全部注入新增估算 | 约 2.14 万 token，占全会话总 token 约 0.23% |
| 其中常量纪律占注入估算比 | 约 80.2%（仅表示体积占比，不表示缓存命中；缓存论断已撤回） |
| 会话缓存读取占输入比 | 95% 以上 |

**同步补文档**：命令执行纪律提醒自 v0.1.0 起已在包内（随推理锚点同车注入、沿用同一指纹去重节奏，不单独排队、不无限堆叠），但 v0.1.0 的 README 成本章节漏写，v0.1.1 已补齐。

**安装**：

```sh
dsh plugin --profile <你的profile> add github:JiewiW/dsh-cot-anchor#v0.1.1
# 或
gh release download v0.1.1 --repo JiewiW/dsh-cot-anchor
dsh plugin --profile <你的profile> add ./dsh-cot-anchor-0.1.1.tgz
```

## v0.1.0 — 思考锚点首版

**面向问题**：DeepSeek-V4-Flash 等思考链极度冗余的模型，在长任务里反复"重新推导同一件事"。

## 真实数据刻画的症状

来自一次对 DeepSeek-V4-Flash 的会话日志分析：

| 指标 | 数字 | 含义 |
| --- | --- | --- |
| 思考 : 文本输出 | **14 : 1 ~ 24 : 1** | 模型每写一个字给用户，就要消耗 14~24 个字的"思考" |
| 单条带 reasoning 的消息平均宣告"接下来要做 X" | **1.6 ~ 3.6 次** | 但兑现率显著偏低 |
| reasoning 块平均长度 | ~7,000 字 | 极度啰嗦 |
| "宣布决定性证据齐全" | 几乎每轮思考一次 | 然后接着说"接下来要验证 XXX" |

## 用户能在聊天窗口直接看到的失控形态

- **原地重复**：同一段话说几遍，措辞微调但推进为零
- **伪工具调用**：把工具调用写成普通文本（如 `<seed:tool_call>...</seed:tool_call>`）塞进正文
- **递增数字流**：思考里突然输出无意义的递增数字（`639.640) 640.641)…`）
- **自吹决定性证据**：每思考一次就来一次"决定性证据齐全"，然后紧接"接下来要验证 XXX"
- **结论被重新发现**：上一轮写明白的事，下一轮又被当作新信息重新推导

## 本插件做什么

1. **结论回流**：每次工具结果后，从最新一段思考里抽取已成立的结论（最多 3 条、每条 ≤ 220 字），作为用户消息插回上下文。下一步思考起手就能看到这些结论，不必再推一遍。
2. **失控形态打断**：在生成过程中按 32 字符一次的频率检查，一旦发现上述任何一种失控形态，立即切断当前请求、把已生成部分作为正常消息落盘、把锚点排进下一步、让回合续跑。模型不会因为一次误判丢失整轮工作。

## 安装

```sh
dsh plugin --profile <你的profile> add github:JiewiW/dsh-cot-anchor#v0.1.0
```

或下载 tarball：

```sh
gh release download v0.1.0 --repo JiewiW/dsh-cot-anchor
dsh plugin --profile <你的profile> add ./dsh-cot-anchor-0.1.0.tgz
```

## 文档

- `README.md` — 完整说明，52 个设置项逐项解释（含功能、能力边界、成本、建议值）
- `docs/softcut-kernel-port.md` — 在 0.1.5-rc.3+ 内核上恢复生成中途软切的移植工具与指南
- `docs/DISTRIBUTION.md` — 分发方式
- `tools/apply-softcut-port.mjs` — 可分发版内核移植脚本
- `tools/trace-softcut.mjs` — 从会话日志取证软切是否真的发生

## 兼容性

| 能力 | DSH 版本 |
| --- | --- |
| 结论注入、设置页 | 0.1.5 起全部版本 |
| 生成中途打断（软切断） | **仅 0.1.5-rc.1 / 0.1.5-rc.2** |

0.1.5-rc.3 起内核不再提供生成中途打断所需的 `agent/soft-cut` 钩子。结论注入在所有版本都可用。是否启用了软切断，以设置页顶部的能力提示条为准。

## 许可

MIT
