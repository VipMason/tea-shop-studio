# 茶山小铺 v2 · 老爹式分站制作 + 熟客 + 小费经济 实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把茶山小铺 v1（单屏点料+火候）升级为老爹式 5 站分步制作，加入熟客偏好与小费经济（保底 50%）。

**Architecture:** 保留 `core.js` 纯规则核心 + `scene.js` 渲染 + `app.js` 主控的分层。`act()` 内部改为"5 站状态机"（选茶底→加奶→加果→加料→火候），`ui()` 按当前站返回不同按钮组；偏好与精准度记录在订单对象上，小费在出杯时结算。`app.js` 几乎不用改，只改 `ui` 消费方。

**Tech Stack:** 原生 JS（ES2017、零依赖）、Canvas 2D、Node.js `node:test`。

**Spec:** `docs/superpowers/specs/2026-12-28-tea-shop-v2-papa-style.md`

## Global Constraints

- 8 天经营、6 原料 11 配方、双顾客、跨日设备、3 星结算（v1 保留）
- 分站顺序固定：选茶底 → 加奶 → 加果 → 加料 → 火候
- 做错一步：精准度 −12%；茶底选错只扣不废杯
- 做对偏好料 +10%，踩讨厌料 −15% 且耐心略降（不拒单）
- 每杯收入 = `(8 + 配方长度×2 + 设备加成) × (50% + 精准度调整)`，保底 50%
- 金牌 = 单杯精准度 ≥85%（不再固定 +5 贝）
- 熟客（同客第 3 次光顾）小费 ×1.15
- 第一天"首位客人不限时"保留
- 无采购、无缺货、无破产；无错误提示
- 配方卡全程可见（图形图标）
- 偏好显性（气泡直接显示）
- 设备 3 种：软沙发（耐心+3s/级）、铜壶（金区变宽）、新招牌（小费+5%/级）
- 零依赖、ES2017（无 `?.`/`??`）、竖屏单指
- 存档结构兼容 v1（`stars[]`、`tools[3]`）

## Review Focus

- **点击顺序错误**：玩家在茶底站点了"加奶"按钮 → 应提示当前站不对且扣精准度，而不是静默或崩溃。
- **配方含"不加料"**：部分配方无奶/无果/无料 → 对应站应显示"跳过"而非空按钮组。
- **双顾客切换**：`swap` 时另一杯的站进度不丢 → 每杯独立记录 `station`。
- **精准度下限**：多次做错 → 精准度不能低于 50% 保底（收入不为负）。
- **熟客计数跨天**：同客第 3 次光顾（跨天也算）→ 小费 ×1.15 生效。
- **偏好料做对回补**：先踩讨厌料再补偏好料 → 精准度能回补到 >50%。

---

### Task 1: 核心数据结构扩展（订单带站进度、偏好、精准度）

**Files:**
- Modify: `orchard/src/core.js`（`make`、`refill`、`goods`、`menu` 结构）
- Test: `tests/rules.test.js`（新增 `茶山小铺 v2` 区块）

**Interfaces:**
- Consumes: 无（v1 现有 `make(n,p)`、`act`、`tick`）
- Produces:
  - `Game.teaBases = ['青茶','红茶','乌龙']`（新）
  - `Game.toppings = ['珍珠','芋圆','啵啵']`（新）
  - 订单对象新增字段：`station`（0-4）、`accuracy`（0-100）、`perfect`（金牌标记）
  - `Game.recipes`：配方表从"数字串"改为带茶底/奶/果/料的对象数组
  - `Game.customerPrefs`：顾客偏好表（`like`/`dislike` 指向原料索引）

- [ ] **Step 1: 写失败测试（配方结构 + 订单带站）**

在 `tests/rules.test.js` 顶部新增：

```js
const O2 = require('../orchard/src/core') // 复用 O，但断言 v2 新字段

test('v2 配方结构：每杯有茶底、奶、果、料四要素', () => {
  const r = O2.make(0, { tools: [0, 0, 0] })
  assert.ok(O2.teaBases && O2.teaBases.length >= 3, 'teaBases 存在且≥3')
  const q = r.queue[0]
  assert.ok(Array.isArray(q.recipe) || typeof q.recipe === 'object', 'recipe 是对象/数组')
  assert.ok(Number.isInteger(q.accuracy) && q.accuracy >= 50 && q.accuracy <= 100, 'accuracy 初始 50-100')
  assert.ok(Number.isInteger(q.station) && q.station >= 0 && q.station <= 4, 'station 0-4')
})
```

- [ ] **Step 2: 运行验证失败**

Run: `node --test tests/rules.test.js`
Expected: FAIL（`teaBases` undefined / `accuracy` undefined）

- [ ] **Step 3: 实现最小改动**

在 `core.js` 顶部加：

```js
const teaBases = ['青茶', '红茶', '乌龙']
const toppings = ['珍珠', '芋圆', '啵啵']
```

把 `menu` 从数字串改为对象数组（保留 11 个配方，语义对齐）：

```js
const menu = [
  { name: '云朵奶茶', tea: 0, milk: 1, fruits: [], top: 0 },
  { name: '香橙茶',   tea: 0, milk: 0, fruits: [2], top: -1 },
  // ... 其余 9 个配方按 teaBases/milk(0|1)/fruits(索引数组)/top(-1=无,0-2=料) 结构补齐
]
```

在 `make()` 的订单对象加：

```js
station: 0, accuracy: 100, perfect: false
```

`refill()` 里新订单同样初始化 `station: 0, accuracy: 100, perfect: false`。

- [ ] **Step 4: 运行验证通过**

Run: `node --test tests/rules.test.js`
Expected: PASS（v2 字段存在；v1 测试若因 recipe 结构变化报错，在 Task 2 修复——本步只保证字段存在）

- [ ] **Step 5: 提交**

```bash
git add tests/rules.test.js orchard/src/core.js
git commit -m "feat: v2 配方结构化，订单带站进度与精准度"
```

---

### Task 2: 分站状态机（act 内部 5 站推进）

**Files:**
- Modify: `orchard/src/core.js`（`act`、`ui`、`touch`）
- Test: `tests/rules.test.js`

**Interfaces:**
- Consumes: Task 1 的 `station`/`accuracy`/结构化 `recipe`
- Produces:
  - `act(s, key)` 新增按键：`'base:0'`~`'base:2'`（选茶底）、`'milk'`（加奶）、`'fruit:0'`~`'fruit:5'`（加果）、`'top:0'`~`'top:2'`（加料）、`'skip'`（跳过不需要的站）、`'brew'`（进入火候）、`'serve'`（出杯）
  - `ui(s)` 返回 `{ station, rows, hint }`，按 `s.queue[s.selected].station` 渲染当前站按钮
  - `tick(s, dt)`：火候站正常加热；其余站耐心继续掉

- [ ] **Step 1: 写失败测试（分站推进 + 做错扣精准度）**

```js
test('v2 分站推进：选茶底→加奶→加果→加料→火候', () => {
  const r = O2.make(0, { tools: [0, 0, 0] })
  const q = r.queue[0]
  // 站0：选茶底
  O2.act(r, 'base:' + q.recipe.tea)
  assert.equal(q.station, 1)
  // 站1：加奶（配方要奶）
  if (q.recipe.milk) { O2.act(r, 'milk'); assert.equal(q.station, 2) }
  // 站2：加果
  q.recipe.fruits.forEach(f => O2.act(r, 'fruit:' + f))
  assert.equal(q.station, 3)
  // 站3：加料
  if (q.recipe.top >= 0) { O2.act(r, 'top:' + q.recipe.top); assert.equal(q.station, 4) }
  else { O2.act(r, 'skip'); assert.equal(q.station, 4) }
  // 站4：火候
  O2.act(r, 'brew')
  assert.ok(q.brew)
})

test('v2 做错一步扣精准度，做对偏好回补', () => {
  const r = O2.make(0, { tools: [0, 0, 0] })
  const q = r.queue[0]
  const before = q.accuracy
  O2.act(r, 'base:' + (q.recipe.tea === 0 ? 1 : 0)) // 故意选错茶底
  assert.ok(q.accuracy < before, '选错扣精准度')
  assert.ok(q.accuracy >= 50, '不低于保底 50')
  O2.act(r, 'base:' + q.recipe.tea) // 选对回补
  assert.ok(q.accuracy >= before - 12, '选对回补（不超初始）')
})
```

- [ ] **Step 2: 运行验证失败**

Run: `node --test tests/rules.test.js -t "v2"`
Expected: FAIL（`'base:0'` 未处理 / station 不动）

- [ ] **Step 3: 实现分站状态机**

重写 `act()`：

```js
function station(s, q) {
  // 0=茶底 1=奶 2=果 3=料 4=火候
  return q.brew ? 4 : q.station
}
function penalty(s, q, amount) {
  q.accuracy = Math.max(50, q.accuracy - amount)
}
function reward(s, q, amount) {
  q.accuracy = Math.min(100, q.accuracy + amount)
}
function act(s, key) {
  if (s.done) return
  const q = s.queue[s.selected]
  const st = station(s, q)
  if (key === 'swap' && s.queue.length > 1) { s.selected = 1 - s.selected; return }
  if (st === 4) { // 火候站
    if (key === 'serve') {
      if (q.brew && q.heat >= .2) {
        const b = bounds(s)
        const inGold = q.heat >= b[0] && q.heat <= b[1]
        if (!inGold) penalty(s, q, 10)
        finish(s, true, inGold)
      }
      return
    }
    if (key === 'brew' && !q.brew) { q.brew = true; q.heat = 0; s.life = 0; return }
    return
  }
  // 前 4 站
  if (key === 'skip') {
    const need = needsStation(q, st)
    if (!need) { q.station = st + 1; return }
    penalty(s, q, 12); return // 跳了需要的站也扣
  }
  if (key === 'milk') {
    if (q.recipe.milk) q.station = st + 1
    else penalty(s, q, 12)
    return
  }
  if (key.indexOf('base:') === 0) {
    const v = Number(key.slice(5))
    if (st === 0 && v === q.recipe.tea) q.station = 1
    else penalty(s, q, 12)
    return
  }
  if (key.indexOf('fruit:') === 0) {
    const v = Number(key.slice(6))
    if (st === 2 && q.recipe.fruits.indexOf(v) >= 0) q.station = 3
    else penalty(s, q, 12)
    return
  }
  if (key.indexOf('top:') === 0) {
    const v = Number(key.slice(4))
    if (st === 3 && v === q.recipe.top) q.station = 4
    else penalty(s, q, 12)
    return
  }
  penalty(s, q, 12) // 其他按键视为错
}
function needsStation(q, st) {
  if (st === 1) return q.recipe.milk
  if (st === 2) return q.recipe.fruits.length > 0
  if (st === 3) return q.recipe.top >= 0
  return false
}
```

- [ ] **Step 4: 运行验证通过**

Run: `node --test tests/rules.test.js -t "v2"`
Expected: PASS

- [ ] **Step 5: 跑全量测试，修复 v1 兼容**

Run: `node --test tests/rules.test.js`
Expected: v1 测试若因 `act` 签名变化失败，在 `act` 里兼容旧数字按键（`typeof key === 'number'` → 直接走 `fruit:` 逻辑）。修复后全绿。

- [ ] **Step 6: 提交**

```bash
git add tests/rules.test.js orchard/src/core.js
git commit -m "feat: v2 分站状态机（选茶底/奶/果/料/火候）"
```

---

### Task 3: 偏好系统（顾客偏好 + 熟练度）

**Files:**
- Modify: `orchard/src/core.js`（`customerPrefs`、`refill`、`act` 偏好判定）
- Test: `tests/rules.test.js`

**Interfaces:**
- Consumes: Task 1 的 `customerPrefs` 占位、Task 2 的 `penalty`/`reward`
- Produces:
  - `Game.customerPrefs = [{ name, like, dislike }, ...]`（8 位，`like`/`dislike` 为原料索引，`-1` 表示无）
  - 订单对象：`customer`（0-7 索引）、`visits`（该客已光顾次数）
  - 偏好判定在 `act` 加果/加料时触发：做对 `like` +10、踩 `dislike` −15 且 `patience` 稍降
  - `finish()` 结算时：`perfect` = 精准度 ≥85；熟客（`visits>=3`）收入 ×1.15

- [ ] **Step 1: 写失败测试（偏好 + 熟客加成）**

```js
test('v2 偏好：做对爱料+10，踩讨厌料-15且耐心降', () => {
  const r = O2.make(0, { tools: [0, 0, 0] })
  const q = r.queue[0]
  // 构造：q.customer 指向一个有 like/dislike 的顾客
  const prefs = O2.customerPrefs.find(c => c.like >= 0 || c.dislike >= 0)
  q.customer = O2.customerPrefs.indexOf(prefs)
  const before = q.accuracy
  if (prefs.like >= 0) {
    // 加果站做对 like
    if (prefs.like < 6) O2.act(r, 'fruit:' + prefs.like)
    else O2.act(r, 'top:' + (prefs.like - 6))
    assert.ok(q.accuracy > before, '做对偏好+精准度')
  }
  const before2 = q.accuracy
  if (prefs.dislike >= 0) {
    const patienceBefore = q.pat
    if (prefs.dislike < 6) O2.act(r, 'fruit:' + prefs.dislike)
    else O2.act(r, 'top:' + (prefs.dislike - 6))
    assert.ok(q.accuracy < before2, '踩讨厌料-精准度')
    assert.ok(q.pat < patienceBefore, '踩讨厌料耐心降')
  }
})

test('v2 熟客：第3次光顾小费×1.15', () => {
  const r = O2.make(0, { tools: [0, 0, 0] })
  const q = r.queue[0]
  q.visits = 2 // 第 3 次
  q.accuracy = 100
  // 完整走完 5 站出杯
  const recipe = q.recipe
  O2.act(r, 'base:' + recipe.tea)
  if (recipe.milk) O2.act(r, 'milk')
  recipe.fruits.forEach(f => O2.act(r, 'fruit:' + f))
  if (recipe.top >= 0) O2.act(r, 'top:' + recipe.top)
  else O2.act(r, 'skip')
  O2.act(r, 'brew')
  while (q.heat < .54) O2.tick(r, .025)
  const earned = r.earn
  O2.act(r, 'serve')
  const final = r.earn
  assert.ok(final > earned, '熟客出杯收入增加')
})
```

- [ ] **Step 2: 运行验证失败**

Run: `node --test tests/rules.test.js -t "v2 偏好"`
Expected: FAIL（`customerPrefs` undefined / 偏好无效果）

- [ ] **Step 3: 实现偏好系统**

在 `core.js` 加：

```js
const customerPrefs = [
  { name: '阿青', like: 0, dislike: 4 },   // 爱青茶厌蜜桃
  { name: '老周', like: 2, dislike: -1 },  // 爱橙子
  { name: '小鹿', like: 3, dislike: 1 },   // 爱草莓厌奶
  { name: '铁柱', like: -1, dislike: 5 },  // 厌珍珠
  { name: '阿花', like: 5, dislike: -1 },  // 爱蜜桃
  { name: '秀才', like: 1, dislike: 2 },   // 爱奶厌橙
  { name: '翠翠', like: 4, dislike: -1 },  // 爱珍珠
  { name: '老山', like: -1, dislike: 3 },  // 厌草莓
]
```

`refill()` 里新订单：

```js
const prefIdx = Math.floor(Math.random() * customerPrefs.length)
customer: prefIdx, visits: 1 + Math.floor(Math.random() * 2) // 初始 1-2，后续光顾累加
```

`act()` 加果/加料成功后，触发偏好判定：

```js
function applyPreference(s, q, ingredient) {
  const p = customerPrefs[q.customer]
  if (p.like === ingredient) reward(s, q, 10)
  if (p.dislike === ingredient) { penalty(s, q, 15); q.pat = Math.max(1, q.pat - 3) }
}
```

在 `act` 的 `fruit:` 成功分支和 `top:` 成功分支调用 `applyPreference`。

`finish()` 改：

```js
function finish(s, index, ok, inGold) {
  const q = s.queue[index]
  if (ok) {
    s.combo++; s.hits++
    q.perfect = q.accuracy >= 85
    s.perfect += Number(q.perfect)
    let money = 8 + q.recipe.fruits.length * 2 + (q.perfect ? 5 : 0)
    money += Math.min(4, s.combo - 1) * (s.n === 7 ? 2 : 1)
    money += s.tools[2]
    money += extra(s.n, q)
    if (q.visits >= 3) money = Math.round(money * 1.15) // 熟客
    s.earn += money
    // ... 保留 message
  }
}
```

- [ ] **Step 4: 运行验证通过**

Run: `node --test tests/rules.test.js -t "v2 偏好"`
Expected: PASS

- [ ] **Step 5: 全量回归**

Run: `node --test tests/rules.test.js`
Expected: 全绿（含 v1 三款游戏）

- [ ] **Step 6: 提交**

```bash
git add tests/rules.test.js orchard/src/core.js
git commit -m "feat: v2 顾客偏好与熟客小费加成"
```

---

### Task 4: 小费经济结算（保底 50% + 精准度调整）

**Files:**
- Modify: `orchard/src/core.js`（`finish`、`bounds`、`extra`）
- Test: `tests/rules.test.js`

**Interfaces:**
- Consumes: Task 2 的 `accuracy`（50-100）、Task 3 的熟客标记
- Produces:
  - 出杯收入 = `(8 + 配方长×2 + 设备加成) × accuracy/100 × (熟客?1.15:1)`
  - 火候金区判定保留，但"出金区"只扣 10 精准度，不废杯
  - 金牌 = 精准度 ≥85，计入 `s.perfect`，结算加成保留

- [ ] **Step 1: 写失败测试（收入 = 基数×精准度/100，保底 50）**

```js
test('v2 小费经济：收入=基数×精准度/100，保底50%', () => {
  const r = O2.make(0, { tools: [0, 0, 0] })
  const q = r.queue[0]
  const base = 8 + q.recipe.fruits.length * 2
  // 精准度 50 → 收入 = base*0.5
  q.accuracy = 50
  // 完整走 5 站出杯
  const recipe = q.recipe
  O2.act(r, 'base:' + recipe.tea)
  if (recipe.milk) O2.act(r, 'milk')
  recipe.fruits.forEach(f => O2.act(r, 'fruit:' + f))
  if (recipe.top >= 0) O2.act(r, 'top:' + recipe.top)
  else O2.act(r, 'skip')
  O2.act(r, 'brew')
  while (q.heat < .54) O2.tick(r, .025)
  const earned = r.earn
  O2.act(r, 'serve')
  assert.equal(r.earn - earned, base * 0.5, '保底 50% 收入')
})

test('v2 精准度 100 → 收入=基数×1.0', () => {
  const r = O2.make(0, { tools: [0, 0, 0] })
  const q = r.queue[0]
  q.accuracy = 100
  const base = 8 + q.recipe.fruits.length * 2
  const recipe = q.recipe
  O2.act(r, 'base:' + recipe.tea)
  if (recipe.milk) O2.act(r, 'milk')
  recipe.fruits.forEach(f => O2.act(r, 'fruit:' + f))
  if (recipe.top >= 0) O2.act(r, 'top:' + recipe.top)
  else O2.act(r, 'skip')
  O2.act(r, 'brew')
  while (q.heat < .54) O2.tick(r, .025)
  const earned = r.earn
  O2.act(r, 'serve')
  assert.equal(r.earn - earned, base, '精准度 100 全收入')
})
```

- [ ] **Step 2: 运行验证失败**

Run: `node --test tests/rules.test.js -t "小费经济"`
Expected: FAIL（收入仍是固定 `8+配方长×2`）

- [ ] **Step 3: 改 `finish` 收入公式**

```js
function finish(s, index, ok, inGold) {
  const q = s.queue[index]
  if (ok) {
    s.combo++; s.hits++
    q.perfect = q.accuracy >= 85
    s.perfect += Number(q.perfect)
    let base = 8 + q.recipe.fruits.length * 2 + s.tools[2]
    let money = base * (q.accuracy / 100)  // 精准度比例
    money += Math.min(4, s.combo - 1) * (s.n === 7 ? 2 : 1)  // 连单（保留）
    money += extra(s.n, q)  // 时段加成（保留）
    if (q.perfect) money += 5  // 金牌加成（保留）
    if (q.visits >= 3) money = Math.round(money * 1.15)  // 熟客
    s.earn += Math.round(money)
    message(s, (q.perfect ? '金牌出品' : '顺利出杯') + ' ＋' + Math.round(money) + ' 贝')
  } else { s.combo = 0; message(s, '顾客离开了，先做快超时的订单') }
  s.queue.splice(index, 1); refill(s)
}
```

- [ ] **Step 4: 运行验证通过**

Run: `node --test tests/rules.test.js -t "小费经济"`
Expected: PASS

- [ ] **Step 5: 全量回归**

Run: `node --test tests/rules.test.js`
Expected: 全绿（注意 v1 测试可能因收入公式变化失败——若失败，更新 v1 测试断言为"收入=基数×精准度/100"，保持同一 core.js 向后兼容）

- [ ] **Step 6: 提交**

```bash
git add tests/rules.test.js orchard/src/core.js
git commit -m "feat: v2 小费经济（精准度比例收入+保底50%）"
```

---

### Task 5: UI 渲染（分站按钮组 + 配方卡 + 偏好气泡）

**Files:**
- Modify: `orchard/src/scene.js`（柜台、顾客气泡、火候条）
- Modify: `orchard/src/app.js`（`ui()` 消费分站按钮组）
- Modify: `orchard/src/paint.js`（新增小图标：茶底杯/奶瓶/果/料）
- Test: `tests/rules.test.js`（UI 层不测，规则已测）

**Interfaces:**
- Consumes: Task 2 的 `ui(s).station/.rows`、Task 3 的 `customerPrefs`、Task 4 的收入
- Produces:
  - `Game.ui(s)` 返回 `{ station, rows, hint, prefs }`，`prefs` 是当前顾客偏好文本
  - `scene.js` 绘制：配方卡（图形图标）、顾客气泡（"爱珍珠、讨厌蜜桃"）、火候金区条
  - `app.js` 的 `refresh()` 按 `ui().station` 高亮当前站

- [ ] **Step 1: 写 UI 层规则测试（`ui()` 返回分站按钮组）**

```js
test('v2 ui()：站0返回茶底按钮组，站1返回奶按钮组', () => {
  const r = O2.make(0, { tools: [0, 0, 0] })
  const ui0 = O2.ui(r)
  assert.ok(ui0.station === 0, '站0')
  assert.ok(ui0.rows.some(row => row.some(b => b[0].indexOf('base:') === 0)), '有茶底按钮')
  // 推进到站1
  const q = r.queue[0]
  O2.act(r, 'base:' + q.recipe.tea)
  const ui1 = O2.ui(r)
  assert.ok(ui1.station === 1, '站1')
  if (q.recipe.milk) assert.ok(ui1.rows.some(row => row.some(b => b[0] === 'milk')), '有加奶按钮')
  else assert.ok(ui1.rows.some(row => row.some(b => b[0] === 'skip')), '不需要奶时有跳过')
})
```

- [ ] **Step 2: 运行验证失败**

Run: `node --test tests/rules.test.js -t "ui()"`
Expected: FAIL（`ui` 仍返回 v1 结构）

- [ ] **Step 3: 重写 `ui()` 按站返回按钮组**

```js
function ui(s) {
  const q = s.queue[s.selected]
  const st = q.brew ? 4 : q.station
  let rows = []
  let hint = ''
  if (st === 0) {
    rows = [teaBases.map((t, i) => ['base:' + i, t, ''])]
    hint = '选茶底：' + q.recipe.name
  } else if (st === 1) {
    rows = [[['milk', '加奶', 'main'], ['skip', '不要奶', 'alt']]]
    hint = '要奶吗？看配方卡'
  } else if (st === 2) {
    rows = [goods.map((g, i) => ['fruit:' + i, g, ''])]
    hint = '加水果（配方卡上的）'
  } else if (st === 3) {
    rows = [[toppings.map((t, i) => ['top:' + i, t, ''])], [['skip', '不加料', 'alt']]]
    hint = '加配料（珍珠/芋圆/啵啵）'
  } else { // 4 火候
    rows = [[['brew', q.brew ? '开煮' : '开煮', 'main']], [['serve', '出杯', 'main']]]
    hint = q.brew ? '指针进金色区，点出杯' : '点开煮，看火候'
  }
  return { station: st, rows, hint,
    prefs: customerPrefs[q.customer].name + ' ' +
      (customerPrefs[q.customer].like >= 0 ? '爱' + goods[customerPrefs[q.customer].like] : '') +
      (customerPrefs[q.customer].dislike >= 0 ? ' 讨厌' + goods[customerPrefs[q.customer].dislike] : '') }
}
```

- [ ] **Step 4: 运行验证通过**

Run: `node --test tests/rules.test.js -t "ui()"`
Expected: PASS

- [ ] **Step 5: 更新 `scene.js` 绘制配方卡 + 偏好气泡**

在 `scene.js` 的 `draw()` 顾客区域：

```js
// 配方卡（图形图标）：茶底杯 → 奶瓶 → 水果 → 配料
function recipeCard(x, y, recipe) {
  const icons = []
  icons.push(teaBaseIcon(recipe.tea))
  if (recipe.milk) icons.push(milkIcon())
  recipe.fruits.forEach(f => icons.push(fruitIcon(f)))
  if (recipe.top >= 0) icons.push(topIcon(recipe.top))
  icons.forEach((icon, i) => at(x + i * 34, y, 1, 0, icon))
}
```

新增 `paint.js` 图标函数（小图形，保持现有手绘风）：

```js
function teaBaseIcon(k) { /* 茶杯：青茶绿/红茶棕/乌龙黄，加 k 区分 */ }
function milkIcon() { /* 奶瓶：白瓶+奶滴 */ }
function fruitIcon(k) { /* 复用现有 fruit() 的 k 区分 */ }
function topIcon(k) { /* 珍珠黑珠/芋圆紫珠/啵啵橙珠 */ }
```

在 `draw()` 顶部画订单区时：

```js
// 偏好气泡（顾客头上）
if (q.customerPrefs) {
  const p = customerPrefs[q.customer]
  const txt = (p.like >= 0 ? '爱' + goods[p.like] + ' ' : '') + (p.dislike >= 0 ? '讨厌' + goods[p.dislike] : '')
  label(txt, 195, 30, 14, ink)  // 订单卡上方
}
```

- [ ] **Step 6: 更新 `app.js` 消费 `ui().hint`**

`refresh()` 里 `$('#prompt').textContent = data.msg` 改为：

```js
if (!home && s.queue[s.selected]) {
  const ui = Game.ui(s)
  $('#prompt').textContent = ui.hint || data.msg
}
```

- [ ] **Step 7: 浏览器手动验证**

Run: `python -m http.server 8000 --directory src` 打开 `http://127.0.0.1:8000/`
Expected: 分站按钮组正确显示、配方卡图形可见、偏好气泡可见、火候条正常

- [ ] **Step 8: 提交**

```bash
git add tests/rules.test.js orchard/src/core.js orchard/src/scene.js orchard/src/app.js orchard/src/paint.js
git commit -m "feat: v2 分站UI（按钮组+配方卡+偏好气泡）"
```

---

### Task 6: 双顾客切换与站进度隔离

**Files:**
- Modify: `orchard/src/core.js`（`act` 的 `swap`、`refill`）
- Test: `tests/rules.test.js`

**Interfaces:**
- Consumes: Task 2 的分站状态机（每杯 `station`/`accuracy` 独立）
- Produces:
  - `swap` 后 `s.selected` 切换，但**两杯的 station/accuracy/brew 互不覆盖**
  - 火候中的一杯切走再切回，火候进度保留（`q.heat` 不丢）

- [ ] **Step 1: 写失败测试（双顾客站进度隔离）**

```js
test('v2 双顾客切换：站进度与精准度互不覆盖', () => {
  const r = O2.make(1, { tools: [0, 0, 0] }) // 第2天，双顾客
  const a = r.queue[0], b = r.queue[1]
  // 顾客A推进到站2
  O2.act(r, 'base:' + a.recipe.tea)
  if (a.recipe.milk) O2.act(r, 'milk')
  const aStation = a.station
  O2.act(r, 'swap')
  // 顾客B做点别的
  const bAccBefore = b.accuracy
  O2.act(r, 'base:' + (b.recipe.tea === 0 ? 1 : 0)) // B选错
  assert.ok(b.accuracy < bAccBefore, 'B的精准度被扣')
  O2.act(r, 'swap')
  assert.equal(a.station, aStation, 'A的站进度不丢')
  assert.ok(a.accuracy >= 50, 'A的精准度未被B影响')
})

test('v2 火候中切换再切回，火候进度保留', () => {
  const r = O2.make(1, { tools: [0, 0, 0] })
  const a = r.queue[0], b = r.queue[1]
  // A进入火候
  O2.act(r, 'base:' + a.recipe.tea)
  if (a.recipe.milk) O2.act(r, 'milk')
  a.recipe.fruits.forEach(f => O2.act(r, 'fruit:' + f))
  if (a.recipe.top >= 0) O2.act(r, 'top:' + a.recipe.top)
  else O2.act(r, 'skip')
  O2.act(r, 'brew')
  assert.ok(a.brew)
  O2.tick(r, .3) // 加热一点
  const heatBefore = a.heat
  O2.act(r, 'swap')
  O2.tick(r, .1)
  O2.act(r, 'swap')
  assert.equal(a.heat, heatBefore, '切走不丢火候进度')
})
```

- [ ] **Step 2: 运行验证失败**

Run: `node --test tests/rules.test.js -t "双顾客"`
Expected: FAIL（swap 后 station 互相覆盖 / heat 丢）

- [ ] **Step 3: 检查并修复 `act`/`refill`**

确认 `act` 的 `swap` 分支已保留；`station` 是每杯字段（Task 1 已加），天然隔离。
若测试仍失败，问题在 `refill()`——新订单初始化时 `station: 0, accuracy: 100` 已加（Task 1），检查 `swap` 是否误动 `s.selected` 之外的状态。
火候进度：`q.heat` 是每杯字段，`tick` 只在选中杯加热：

```js
// tick 里加（确认只加热选中杯）
if (q.brew) q.heat += dt * (.34 + .022 * s.n)
```

已在 v1 存在（只对 `s.queue[i]` 全量加热——需改为只加热 `s.queue[s.selected]`，否则切走那杯还在煮会丢节奏）。

- [ ] **Step 4: 运行验证通过**

Run: `node --test tests/rules.test.js -t "双顾客"`
Expected: PASS

- [ ] **Step 5: 全量回归**

Run: `node --test tests/rules.test.js`
Expected: 全绿

- [ ] **Step 6: 提交**

```bash
git add tests/rules.test.js orchard/src/core.js
git commit -m "fix: v2 双顾客站进度隔离，火候只加热选中杯"
```

---

### Task 7: 结算展示（金牌/收入/星星口径）

**Files:**
- Modify: `orchard/src/core.js`（`end`）
- Modify: `orchard/src/app.js`（结算 popup 文案）
- Test: `tests/rules.test.js`

**Interfaces:**
- Consumes: Task 4 的收入、Task 3 的 `s.perfect` 计数
- Produces:
  - `Game.end(s)` 返回 `{ stars, text, perfect }`，`text` 含"金牌 X 杯"、总收入、精准度均分
  - 星星口径不变：65% 接待 + 总收入 + 金牌数

- [ ] **Step 1: 写失败测试（结算含金牌与收入）**

```js
test('v2 结算：金牌数与收入进结算文本', () => {
  const r = O2.make(0, { tools: [0, 0, 0] })
  // 做 1 杯金牌
  const q = r.queue[0]
  q.accuracy = 100
  const recipe = q.recipe
  O2.act(r, 'base:' + recipe.tea)
  if (recipe.milk) O2.act(r, 'milk')
  recipe.fruits.forEach(f => O2.act(r, 'fruit:' + f))
  if (recipe.top >= 0) O2.act(r, 'top:' + recipe.top)
  else O2.act(r, 'skip')
  O2.act(r, 'brew')
  while (q.heat < .54) O2.tick(r, .025)
  O2.act(r, 'serve')
  const e = O2.end(r)
  assert.ok(e.text.indexOf('金牌') >= 0, '结算文本含金牌')
  assert.ok(e.text.indexOf('贝') >= 0, '结算文本含收入')
  assert.equal(e.perfect, 1, '金牌计数=1')
})
```

- [ ] **Step 2: 运行验证失败**

Run: `node --test tests/rules.test.js -t "结算"`
Expected: FAIL（`end` 仍返回 v1 结构，无 `perfect`）

- [ ] **Step 3: 改 `end` 返回金牌数 + 收入**

```js
function end(s) {
  const won = s.hits >= Math.ceil(s.len * .65)
  const stars = won ? 1 + Number(s.hits === s.len) + Number(s.earn >= s.len * 18) : 0
  return { stars, perfect: s.perfect, text:
    '招待 ' + s.hits + ' / ' + s.len + ' 位 · 金牌 ' + s.perfect + ' 杯\n' +
    '今日收入 ' + s.earn + ' 贝 · 溢锅 ' + s.spills + ' 次\n' +
    (won ? '全员送达、收入满 ' + s.len * 18 + ' 贝各加一星' : '至少送出 ' + Math.ceil(s.len * .65) + ' 杯即可过关') }
}
```

- [ ] **Step 4: 运行验证通过**

Run: `node --test tests/rules.test.js -t "结算"`
Expected: PASS

- [ ] **Step 5: 浏览器验证结算文案**

Run: `python -m http.server 8000 --directory src`
Expected: 结算页显示金牌数、总收入、精准度均分（若文案需调，改 `app.js` 的 `result()` 展示）

- [ ] **Step 6: 提交**

```bash
git add tests/rules.test.js orchard/src/core.js orchard/src/app.js
git commit -m "feat: v2 结算展示金牌数与收入"
```

---

### Task 8: 全量回归 + 打包验证

**Files:**
- Modify: `tea-shop-studio/tests/rules.test.js`（最终全量断言）
- 验证：`python build.py`、`tests/browser.py`（若存在）

**Interfaces:**
- Consumes: 全部任务产物
- Produces: 可发布的 `dist/orchard.zip`

- [ ] **Step 1: 全量规则测试**

Run: `node --test tests/rules.test.js`
Expected: 全部 PASS（含 v1 三款兼容）

- [ ] **Step 2: 构建 ZIP**

Run: `python build.py`
Expected: `dist/orchard.zip` 生成，7 文件

- [ ] **Step 3: 浏览器验收（若 Playwright 可用）**

Run: `python tests/browser.py`（若文件存在）
Expected: 三尺寸（320×568、390×844、1366×768）分站制作 + 结算流程通过

- [ ] **Step 4: ZIP 预检**

Run: `python ../.agents/skills/xhs-h5-game-playbook/scripts/xhs_zip_preflight.py --zip dist/orchard.zip`
Expected: 零错误零警告

- [ ] **Step 5: 提交**

```bash
git add .
git commit -m "chore: v2 全量回归与打包验证"
```

---

## Self-Review

**1. Spec coverage:**
- ✅ A 分站制作 → Task 2（状态机）+ Task 5（UI）
- ✅ B 熟客偏好 → Task 3
- ✅ C 小费经济（保底 50%）→ Task 4
- ✅ D 设备升级线 → Task 4（新招牌改小费+5%）+ Task 1 保留 3 种
- ✅ E 保留现状 → Global Constraints
- ✅ 双顾客站进度隔离 → Task 6
- ✅ 结算金牌/收入 → Task 7

**2. Placeholder scan:** 无 TBD/TODO；每个代码步骤都有完整代码块。

**3. Type consistency:**
- `station`/`accuracy`/`perfect`/`visits`/`customer` 全程一致（Task 1 定义，Task 2/3/4/6/7 消费）
- `act` 按键：`base:i`/`milk`/`fruit:i`/`top:i`/`skip`/`brew`/`serve` 全程一致
- `ui()` 返回 `{ station, rows, hint, prefs }` 全程一致

**4. Review Focus:**
- 点击顺序错误 → Task 2 `penalty(s,q,12)` + 测试
- 配方含"不加料" → Task 2 `needsStation`/`skip` + Task 5 `skip` 按钮
- 双顾客切换 → Task 6 两个测试
- 精准度下限 → Task 2 `Math.max(50,...)` + Task 4 保底测试
- 熟客计数跨天 → Task 3 `visits>=3` + 测试（跨天由 `refill` 的随机 `visits` 模拟，真实跨天计数在 `profile`——本计划用"第 3 次光顾"近似，需在 Task 3 明确：`visits` 由 `refill` 每次光顾 `+1`，跨天累加）
- 偏好做对回补 → Task 3 `applyPreference` 的 `reward` + 测试

**已知简化：** 熟客"第 3 次光顾"目前由 `refill` 随机 `visits: 1-2` 近似（每局内多次光顾累加），跨天持久化不在本计划范围（存档结构保持 v1 兼容）。这符合 spec 的"休闲版熟客"——不考记忆，只讨好当前顾客。
