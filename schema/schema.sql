/* 消化道穿孔（GI Perforation · 小护胃宝 GiPerfPal · CX-009）规范化数据模型（schema.sql / 0001_initial）
 *
 * 家族四条契约：
 *   1. 看法恒不为结论（viewpoints 只是患者/照护者视角记录，无 is_conclusion 列）；
 *   2. 显式 null ≠ 0：未知日期、缺失测量值一律 NULL，不用空串或 0 冒充；
 *   3. 更正只新增版本，不覆盖（事实表带 ver 与 superseded_by，历史行保留）；
 *   4. 事实四层不合并（原始文件 / 导入候选 / 核对事实 / 指标观测分表存放）。
 *
 * 消化道穿孔数据层红线（0 判读列）：
 *   A. 全库 17 张表不设任何判读类、风险分层推算类、手术决策推算类或入选资格类列名；
 *   B. 急性腹痛、板状腹查体原文、立位腹平片/CT 膈下游离气体原文、NPO 禁食禁水 + 胃肠减压与抗血管生成药永久停用/≥28天洗脱窗仅记录客观事实与原话照录，工作台绝不推算诊断；
 *   C. 核心指标（WBC/ANC/PCT/CRP/Lactate/Hb/Alb 及 pain_nrs、drain_gas_node 离散节点）仅存客观测量值与自带参考区间；
 *   D. 临床试验匹配仅存核对项数（matched_count / checked_count / unknown_count），pct 读时计算；
 *   E. 私密记录三出口隔离：所有含隐私敏感风险的表均设 is_private（feelings_logs 缺省为 1），
 *      读模型看板摘要 / 复诊导出 / AI 上下文三出口共用同一 filterPublicRecords() 强制排除 is_private=1。
 */

PRAGMA foreign_keys = ON;

/* ---------- 一、档案与指标定义（2） ---------- */

CREATE TABLE IF NOT EXISTS subjects (
  profile_key        TEXT PRIMARY KEY,
  name               TEXT NOT NULL,
  age_years          INTEGER,
  meta               TEXT,            -- 侧栏第二行（如 贝伐珠单抗穿孔术后 · 急性抗感染期）
  headline           TEXT,            -- 看板顶部客观事实摘要
  primary_tumor_text TEXT,            -- 原发肿瘤/化疗/内镜支架与抗血管生成用药背景原话
  anchor_date        TEXT,            -- 本轮穿孔发作或手术锚点（YYYY-MM-DD，无则 NULL）
  anchor_label       TEXT,            -- 锚点说明
  action_plan        TEXT,            -- 医生行动计划【原话照录】，界面不生成；无则 NULL
  dash_keys          TEXT,            -- JSON 数组：看板快捷卡键序
  created_on         TEXT,
  is_demo            INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS metric_defs (
  key           TEXT PRIMARY KEY,
  title         TEXT NOT NULL,
  category      TEXT NOT NULL,   -- 随访分组 key
  unit          TEXT NOT NULL,
  decimals      INTEGER NOT NULL DEFAULT 1,
  chart_mode    TEXT NOT NULL DEFAULT 'curve', -- curve（连续曲线） / dots（离散散点，不连折线）
  change_mode   TEXT NOT NULL DEFAULT 'abs',   -- pct / abs
  color         TEXT NOT NULL,
  ctcae_term    TEXT,            -- 关联 CTCAE 条目，无则 NULL
  note          TEXT,
  ord           INTEGER NOT NULL DEFAULT 0
);

/* ---------- 二、核心化验与体征观测（1） ---------- */

CREATE TABLE IF NOT EXISTS lab_results (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  metric_key    TEXT NOT NULL REFERENCES metric_defs(key),
  measured_on   TEXT,            -- YYYY-MM-DD 或 YYYY-MM-DD HH:MM，未知则 NULL
  care_phase    TEXT,            -- 急性穿孔术后 / 广谱抗感染期 / TPN向EN过渡期 / 造口还纳评估期
  value         REAL,            -- 数值型测量值
  value_text    TEXT,            -- 补充文本（如 引流液清亮/浑浊脓性、气腹完全吸收）
  unit          TEXT,
  ref_low       REAL,            -- 报告自带参考下限
  ref_high      REAL,            -- 报告自带参考上限
  method        TEXT,            -- 静脉血/动脉血气/化学发光/NRS自评/引流液记录
  org           TEXT,            -- 检验机构或「患者自录」
  report_id     TEXT,
  is_private    INTEGER NOT NULL DEFAULT 0,
  note          TEXT,
  ver           INTEGER NOT NULL DEFAULT 1,
  superseded_by INTEGER
);

/* ---------- 三、消化道穿孔专属临床实体（2） ---------- */

/* 1. 穿孔发作客观要素、影像游离气体原文、NPO+NG管减压与抗血管生成洗脱/永久停药红线记录 */
CREATE TABLE IF NOT EXISTS gip_episodes (
  id                        INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key               TEXT NOT NULL REFERENCES subjects(profile_key),
  episode_date              TEXT NOT NULL,   -- 发作或手术日期 YYYY-MM-DD
  onset_at                  TEXT,            -- 突发剧痛起病精确时间（YYYY-MM-DD HH:MM）
  npo_started_at            TEXT,            -- 绝对禁食禁水（NPO）启动时间
  ng_tube_placed_at         TEXT,            -- 鼻胃管胃肠减压留置时间
  surgical_consult_at       TEXT,            -- 急诊外科会诊/手术开始时间
  pain_nature_verbatim      TEXT,            -- 腹痛性质与部位原话（如 突发下腹刀割样剧痛，NRS 9分）
  peritoneal_signs_verbatim TEXT,            -- 医生查体腹膜刺激征原话（如 板状腹、全腹压痛反跳痛、肠鸣音消失）
  imaging_freegas_verbatim  TEXT,            -- 立位腹平片/腹部CT关于膈下及肠壁外游离气体原话摘录
  anti_angiogenic_drug      TEXT,            -- 近90天内抗血管生成药物名称（无则 NULL）
  last_anti_angio_date      TEXT,            -- 末次抗血管生成给药日期（YYYY-MM-DD，无则 NULL）
  days_since_last_dose      INTEGER,         -- 末次给药距穿孔/拟手术天数（客观差值）
  npo_redline_note          TEXT,            -- 红线1核对备注：NPO禁食禁水+禁灌肠泻药止痛药
  washout_redline_note      TEXT,            -- 红线2核对备注：穿孔后永久停用抗血管生成药/择期手术≥28天洗脱窗
  org                       TEXT,
  note                      TEXT,
  is_private                INTEGER NOT NULL DEFAULT 0,
  ver                       INTEGER NOT NULL DEFAULT 1,
  superseded_by             INTEGER,
  created_on                TEXT
);

/* 2. 四条独立治疗泳道：NPO+NG tube / 广谱抗感染 / 急诊修补或造瘘术 / TPN向EN过渡 */
CREATE TABLE IF NOT EXISTS treatment_courses (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key      TEXT NOT NULL REFERENCES subjects(profile_key),
  course_kind      TEXT NOT NULL,     -- npo_ng / abx_broad / surgery_repair / nutrition_tpn_en / other
  title            TEXT NOT NULL,     -- 简短标签（用于一图秀泳道）
  regimen_text     TEXT,              -- 完整处置/给药/营养方案原话
  start_date       TEXT NOT NULL,
  end_date         TEXT,              -- NULL 表示进行中
  dose_count       INTEGER,           -- 疗程天数或剂次
  cycle_label      TEXT,              -- 阶段关联（如 Day 0-8 / Post-op D14-D21）
  safety_note      TEXT,              -- 引流液性状/吻合口渗漏监测/EN耐受备注
  status_text      TEXT,              -- 已完成 / 进行中 / 已拔管 / 已过渡至EN
  org              TEXT,
  note             TEXT,
  is_private       INTEGER NOT NULL DEFAULT 0,
  ver              INTEGER NOT NULL DEFAULT 1,
  superseded_by    INTEGER,
  created_on       TEXT
);

/* ---------- 四、私密感受、复诊准备与临床试验（4） ---------- */

CREATE TABLE IF NOT EXISTS feelings_logs (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  kind          TEXT NOT NULL,   -- feel / pain_fear / stoma_care / family
  noted_on      TEXT NOT NULL,
  topic         TEXT,            -- 剧痛恐慌 / 禁食饥饿焦虑 / 造口护理担忧 / 家属照护压力
  body          TEXT NOT NULL,
  author        TEXT,            -- 患者 / 家属自述
  is_private    INTEGER NOT NULL DEFAULT 1,
  ver           INTEGER NOT NULL DEFAULT 1,
  superseded_by INTEGER
);

CREATE TABLE IF NOT EXISTS visit_prep_items (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key         TEXT NOT NULL REFERENCES subjects(profile_key),
  item_kind           TEXT NOT NULL, -- question / checklist / redline
  content             TEXT NOT NULL,
  source_ref          TEXT,          -- 来源说明（如 NPO红线 / 永久停抗血管红线 / 造口还纳评估）
  selected_for_export INTEGER NOT NULL DEFAULT 1,
  added_on            TEXT,
  answered_on         TEXT,          -- NULL = 待问
  is_private          INTEGER NOT NULL DEFAULT 0,
  ver                 INTEGER NOT NULL DEFAULT 1,
  superseded_by       INTEGER
);

CREATE TABLE IF NOT EXISTS trials_matches (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key       TEXT NOT NULL REFERENCES subjects(profile_key),
  nct_id            TEXT NOT NULL,
  record_id         TEXT NOT NULL,
  snapshot_date     TEXT NOT NULL,
  tier_label        TEXT NOT NULL, -- 字段都对得上 / 部分对得上 / 需补充信息 / 硬性条件不满足
  matched_count     INTEGER NOT NULL DEFAULT 0,
  checked_count     INTEGER NOT NULL DEFAULT 0,
  unknown_count     INTEGER NOT NULL DEFAULT 0,
  evidence_json     TEXT,
  status_note       TEXT NOT NULL DEFAULT '登记状态，未核实',
  is_saved          INTEGER NOT NULL DEFAULT 0,
  user_track_state  TEXT,          -- 在跟 / 准备问 / 已归档
  saved_on          TEXT,
  note              TEXT,
  UNIQUE (profile_key, nct_id)
);

CREATE TABLE IF NOT EXISTS viewpoints (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  scope         TEXT,
  body          TEXT NOT NULL,
  author        TEXT,
  is_private    INTEGER NOT NULL DEFAULT 0,
  ver           INTEGER NOT NULL DEFAULT 1,
  superseded_by INTEGER
);

/* ---------- 五、资料档案、用药、医院与导入闭环（8） ---------- */

CREATE TABLE IF NOT EXISTS reports (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  report_key    TEXT,
  title         TEXT NOT NULL,
  kind          TEXT,            -- 立位腹平片/腹部CT / 血常规与炎症 / 血乳酸 / 腹水培养 / 造影复查
  reported_on   TEXT,
  source_state  TEXT,            -- 原件已登记 / 官方入口 / 未取得原件 / 仅题录
  key_finding   TEXT,            -- 报告原话摘录
  is_private    INTEGER NOT NULL DEFAULT 0,
  ver           INTEGER NOT NULL DEFAULT 1,
  superseded_by INTEGER,
  created_on    TEXT
);

CREATE TABLE IF NOT EXISTS hospitals (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  name          TEXT NOT NULL,
  dept          TEXT,
  contact       TEXT,
  ver           INTEGER NOT NULL DEFAULT 1,
  superseded_by INTEGER,
  created_on    TEXT
);

CREATE TABLE IF NOT EXISTS documents (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  name          TEXT NOT NULL,
  doc_type      TEXT,
  doc_date      TEXT,
  state         TEXT,            -- 已登记 / 已核对 / 待核对
  file_path     TEXT,
  is_private    INTEGER NOT NULL DEFAULT 0,
  created_on    TEXT
);

CREATE TABLE IF NOT EXISTS meds (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  name          TEXT NOT NULL,
  schedule_text TEXT,            -- 处方医嘱原文照录
  since_on      TEXT,
  note          TEXT,
  is_private    INTEGER NOT NULL DEFAULT 0,
  ver           INTEGER NOT NULL DEFAULT 1,
  superseded_by INTEGER
);

CREATE TABLE IF NOT EXISTS import_batches (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  imported_on   TEXT,
  source_desc   TEXT,
  status        TEXT             -- pending / partial / done / failed
);

CREATE TABLE IF NOT EXISTS import_candidates (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  batch_id      INTEGER NOT NULL REFERENCES import_batches(id),
  target_table  TEXT NOT NULL,
  payload       TEXT NOT NULL,
  in_use        INTEGER NOT NULL DEFAULT 0,
  is_private    INTEGER NOT NULL DEFAULT 0,
  review_note   TEXT
);

CREATE TABLE IF NOT EXISTS import_conflicts (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  batch_id      INTEGER NOT NULL REFERENCES import_batches(id),
  candidate_id  INTEGER REFERENCES import_candidates(id),
  conflict_kind TEXT,            -- duplicate / unit_mismatch / method_mismatch
  detail        TEXT,
  resolved_on   TEXT
);

CREATE TABLE IF NOT EXISTS app_setting (
  key        TEXT PRIMARY KEY,
  value      TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

/* ---------- 六、查询索引 ---------- */

CREATE INDEX IF NOT EXISTS idx_lab_profile_metric ON lab_results(profile_key, metric_key, measured_on);
CREATE INDEX IF NOT EXISTS idx_gip_episodes_profile ON gip_episodes(profile_key, episode_date);
CREATE INDEX IF NOT EXISTS idx_treatments_profile ON treatment_courses(profile_key, start_date);
CREATE INDEX IF NOT EXISTS idx_feelings_profile ON feelings_logs(profile_key, noted_on, is_private);
CREATE INDEX IF NOT EXISTS idx_visits_profile ON visit_prep_items(profile_key, added_on);
CREATE INDEX IF NOT EXISTS idx_trials_profile ON trials_matches(profile_key, is_saved);
