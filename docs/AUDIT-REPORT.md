# 独立只读审计报告（AUDIT-REPORT）

- **项目名称**：`@xyb-community/gi-perforation-workbench`（小护胃宝 GiPerfPal · 消化道穿孔工作台 · CX-009）
- **版本**：`0.1.0`
- **审计目录**：`/Users/qinxiaoqiang/Downloads/gi-perforation-workbench`
- **审计角色**：`auditor-a3`（Track A 独立 Auditor）
- **审计日期**：`2026-11-28`
- **审计结论**：**PASS（`[audit-pass]`，全量门禁、单测、浏览器探针、源码/数据库红线与四张实渲截图肉眼核验全部通过）**

---

## 一、执行环境与命令门禁核验

在独立环境中加载指定工具链路径：
```bash
export PATH="/opt/homebrew/bin:/Users/qinxiaoqiang/.nvm/versions/node/v22.19.0/bin:$PATH"
```

| 门禁命令 | 核验结果 | 关键证据与输出摘要 |
| --- | --- | --- |
| `npm run check` | **PASS（exit 0）** | 确认 `package.json` `scripts.check` 首两项为 `node scripts/check-frontend-syntax.mjs . && node scripts/check-css-classes.mjs .`；29 个 JS 文件语法全过；使用 **99 个 CSS 类、未定义 0 类（`<= 2`）**；宿主注册契约、烟测、静态引用、断言强度、`check-derivative-leftovers.mjs`（82 文件 0 命中）、`check-primer-links.mjs`（23/23 通过）、AI 面板 14 项契约、资料目录闸门、临床试验四段链路与匹配契约、患者建档闸门、Schema 禁词与 SHA-256、占位符与文案红线、`ui-parity`、路由前缀同源及末尾全量单测全部通过。 |
| `npm test` | **PASS（12/12）** | `db-crud`、`mineru`（0600 Token 落盘、文件优先于环境变量、抽取候选与重复冲突分流）、`package-files`（4 项）、`privacy`（三出口隔离强制过滤 `is_private=1`）、`schema`（17 张表、零判读列）、`server-http`（`/api/health`、`/api/bootstrap` 与 32MB `413` 守卫）、`thresholds`（抗血管洗脱窗、血乳酸、腹痛 NRS 纯函数）、`trial-match`（健康志愿者与预防性疫苗硬性排除）、`ui-parity` 共 **12/12 通过，0 失败**。 |
| `npm run verify:m2` | **PASS（14/14）** | 8/8 一级路由（`dashboard` / `metrics` / `timeline` / `treatment` / `care` / `trials` / `records` / `visits`）渲染正常且零横向溢出；3D 翻转等待 `>= 750ms`（实测 800ms）且双面 `backface-visibility: hidden`；一图秀开关泳道曲线 `path[d]` 坐标完全不变；离散指标 `PAIN_NRS` 仅绘散点无 `<path>`；临床试验健康志愿者硬排除 `0%` / `硬性条件不满足`；390×844 移动端零横向溢出；0 JS/Console 错误。 |

---

## 二、源码、医学红线与数据库审计明细

1. **前任疾病词条与 TODO 残留清零（含首轮退回闭环验证）**：
   - 首轮独立扫描检出 `prototypes/v0.1/style.css:882`（注释含前任仓名）与 `prototypes/v0.1/trial-match.js:101`（正则词条）2 处残留，已于留言板 `#34` 退回 `@builder-a3` 修复并经 `#35` 重建同步至 `public/*`。
   - 复审全仓业务实现、样式、测试、脚本与配置（`dsh/`、`lib/`、`src/`、`public/`、`prototypes/`、`test/`、`schema/`、`scripts/`、`README.md`、`SKILL.md`、`plugin.json`、`package.json`、`cordis.patch.yml`、`NOTICE.md`）：前任疾病/品牌词条命中 **0 处**，`TODO / FIXME / XXX / HACK` 残留 **0 处**。
2. **Schema 与持久化层合规性**：
   - `schema/0001_initial.sql` 与 `schema/schema.sql` 逐字节一致，SHA-256 均为 `159bf36a3d52cb2929be3cd659964aaee80d6f15f5829976543d4aa1fae9c111`，与 `schema/freeze-contract.md` 完全一致。
   - 共 17 张规范化表，**0 判读列**（无 `diagnosis`、`risk_level`、`eligible` 等自动临床裁定字段）；`lib/privacy.mjs` 在看板摘要、复诊导出与 AI 对话草稿三出口统一过滤 `is_private=1` 记录。
3. **双安全红线完整落地**：
   - **红线 1（NPO 绝对禁食禁水 + 胃肠减压）**：疑似消化道穿孔立即绝对禁食禁水（NPO）、严禁自行灌肠或服用泻药/止痛药掩盖板状腹体征、立即留置鼻胃管胃肠减压与急诊外科会诊（落盘于 `docs/g1-medical-spec.md`、`gip_episodes.npo_started_at / ng_tube_placed_at / npo_redline_note`、`lib/thresholds.mjs#classifyPainNrs`、看板双红线横幅与 `README.md`）。
   - **红线 2（穿孔后永久停用抗血管生成药物 + 择期手术 ≥28 天洗脱窗）**：发生贝伐珠单抗/雷莫西尤单抗/阿帕替尼/仑伐替尼相关穿孔后必须永久停用且严禁重启；无穿孔史拟行择期腹部手术或造口还纳术前须满足 `≥ 28` 天洗脱窗（落盘于 `gip_episodes.anti_angiogenic_drug / last_anti_angio_date / days_since_last_dose / washout_redline_note`、`lib/thresholds.mjs#classifyAntiAngiogenicWashout`、临床试验既往穿孔警示与看板状态标签）。
4. **前端视觉与交互硬指标**：
   - **双合成患者档案**：`gip-a`（陈明远·59 岁乙状结肠癌贝伐珠单抗穿孔急诊修补术后急性期）与 `gip-b`（林婉清·47 岁胃 DLBCL 化疗穿孔修补造瘘术后 TPN→EN 营养过渡与造口还纳评估恢复期）。
   - **离散指标散点模式**：7 项连续指标（`WBC`、`ANC`、`PCT`、`CRP`、`LACTATE`、`HB`、`ALB`）采用 `chartMode: 'curve'`；2 项离散节点（`PAIN_NRS` 腹痛 NRS 评分、`DRAIN_GAS_NODE` 引流液与气腹吸收）显式声明 `chartMode: 'dots'`、`discrete: true`，一图秀与迷你图均只绘圆点不连折线。
   - **3D 翻转指标卡防透叠**：`prototypes/v0.1/style.css` 与 `public/style.css` 中 `.flip-face`、`.flip-front`（第 855 行）、`.flip-back`（第 856 行）均显式设置 `backface-visibility: hidden; -webkit-backface-visibility: hidden;`。
   - **一图秀 `padR >= 168` 与错行泳道**：`prototypes/v0.1/app.js` 与 `public/app.js` 中 `padR = 188`（`>= 168`），右侧末端标签完整渲染无截断并做双向垂直防碰撞排布；顶部 4 条治疗泳道（`NPO+NG管减压`、`美罗培南抗感染`、`急诊穿孔修补术`、`TPN→EN过渡`）在 `padT = 96` 独立区域错行绘制，开关泳道不改变曲线 `path[d]` 坐标。
   - **临床试验健康受试者硬性排除**：`TrialMatch.matchTrial` 对健康志愿者（如 `NCT05944310`）及健康成人预防性疫苗研究（如 `NCT06088912`）强制返回 `{ pct: 0, tier: '硬性条件不满足' }`。

---

## 三、截图墙 `read_file` 视觉肉眼验收结论

审计员已通过 `read_file` 逐张审阅实渲截图，确认外观对齐家族两栏视觉基线：

1. `docs/shots/01-dashboard-overview.png`：左侧边栏导航与档案切换器、右侧顶栏与子页签结构清晰；`gip-a` 档案头卡、医生行动计划原话照录、4 张关键指标卡（血乳酸、PCT、CRP、血清白蛋白）及底部「消化道穿孔安全双红线核对」横幅排版端正，无文字裁切或重叠。
2. `docs/shots/02-metrics-cards-flip.png`：「血乳酸 · 最近记录」卡片翻转至背面后，4 次历史测量值与参考区间清晰可读，正面曲线与数字零透叠、零镜像反字、零越界。
3. `docs/shots/03-timeline-chart.png`：顶部 4 条治疗泳道分 4 行错位排布无挤压；`乳酸`、`PCT`、`CRP` 三条连续折线与 `腹痛NRS` 红色离散散点（无连线）层次分明；右侧 `padR = 188` 留白充足，4 行末端标签（`乳酸 1.1 mmol/L`、`PCT 0.38 ng/mL`、`CRP 28.0 mg/L`、`腹痛NRS 1 分`）完整显示、无截断、无相互重叠。
4. `docs/shots/04-mobile-390.png`：390px 窄屏视口下顶栏、侧栏折叠与主内容区自适应单列堆叠，无横向滚动条或边缘裁切。
