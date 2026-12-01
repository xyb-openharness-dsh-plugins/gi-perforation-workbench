/* 小护胃宝 GiPerfPal · 消化道穿孔（GI Perforation · CX-009）合成演示数据（与 SQLite 种子同源）
 * 严格遵循 docs/g1-medical-spec.md：
 *  1. 7 项连续指标（WBC / ANC / PCT / CRP / LACTATE / HB / ALB）+ 2 项离散节点（PAIN_NRS / DRAIN_GAS_NODE, chartMode:'dots'）；
 *  2. 4 条独立治疗泳道（npo_ng / abx_broad / surgery_repair / nutrition_tpn_en）；
 *  3. 双合成档案：gip-a（59岁结直肠癌贝伐珠单抗穿孔急性期）与 gip-b（47岁胃淋巴瘤化疗退缩穿孔造瘘术后营养过渡恢复期）；
 *  4. 所有人物、医院、病历号均为合成示例，私密感受默认 is_private=1（三出口隔离）。
 */
;(function (global) {
  'use strict'

  var TODAY = '2026-11-28'

  var METRIC_GROUPS = [
    { key: 'infection_perfusion', title: '1. 感染与灌注核心指标（WBC / ANC / PCT / CRP / 乳酸）' },
    { key: 'blood_nutrition', title: '2. 贫血与营养愈合储备（血红蛋白 Hb / 白蛋白 Alb）' },
    { key: 'discrete_episodes', title: '3. 腹痛 NRS 与引流液/气腹吸收离散节点' }
  ]

  var METRIC_DEFS = [
    { key: 'WBC', title: '白细胞计数', shortTitle: 'WBC', category: 'infection_perfusion', unit: '×10⁹/L', decimals: 1, chartMode: 'curve', changeMode: 'abs', color: '#1f5a7a', ctcaeTerm: 'WBC count', note: '成人参考 3.5–9.5；化疗后骨髓抑制期穿孔可能不升反降' },
    { key: 'ANC', title: '中性粒细胞绝对值', shortTitle: 'ANC', category: 'infection_perfusion', unit: '×10⁹/L', decimals: 1, chartMode: 'curve', changeMode: 'abs', color: '#2b6cb0', ctcaeTerm: 'Neutrophil count', note: '成人参考 1.8–6.3；<1.5 粒细胞减少，<0.5 重度粒缺' },
    { key: 'PCT', title: '降钙素原', shortTitle: 'PCT', category: 'infection_perfusion', unit: 'ng/mL', decimals: 2, chartMode: 'curve', changeMode: 'pct', color: '#b45309', ctcaeTerm: null, note: '参考 <0.05；>2.0 提示较重腹腔感染风险，关注连续下降趋势' },
    { key: 'CRP', title: 'C-反应蛋白', shortTitle: 'CRP', category: 'infection_perfusion', unit: 'mg/L', decimals: 1, chartMode: 'curve', changeMode: 'pct', color: '#0f766e', ctcaeTerm: null, note: '参考 <10；术后第 3–5 天不降反升需警惕残余感染或渗漏' },
    { key: 'LACTATE', title: '血乳酸', shortTitle: '乳酸', category: 'infection_perfusion', unit: 'mmol/L', decimals: 1, chartMode: 'curve', changeMode: 'abs', color: '#b91c1c', ctcaeTerm: 'Blood lactate', note: '参考 0.5–1.6；>2.0 需复测，≥4.0 为重度低灌注高危客观阈值' },
    { key: 'HB', title: '血红蛋白', shortTitle: 'Hb', category: 'blood_nutrition', unit: 'g/L', decimals: 0, chartMode: 'curve', changeMode: 'abs', color: '#6d28d9', ctcaeTerm: 'Anemia', note: '男 130–175 / 女 115–150；进行性下降提示排查活动性出血' },
    { key: 'ALB', title: '血清白蛋白', shortTitle: 'Alb', category: 'blood_nutrition', unit: 'g/L', decimals: 1, chartMode: 'curve', changeMode: 'abs', color: '#15803d', ctcaeTerm: 'Hypoalbuminemia', note: '参考 40–55；<30 影响吻合口愈合，恢复期评估 EN 过渡与还纳' },
    { key: 'PAIN_NRS', title: '腹痛 NRS 评分', shortTitle: '腹痛NRS', category: 'discrete_episodes', unit: '分', decimals: 0, chartMode: 'dots', discrete: true, changeMode: 'abs', color: '#dc2626', ctcaeTerm: 'Abdominal pain', note: '0–10 分离散节点（不连折线）；≥7 分或伴板状腹立即触发 NPO 红线' },
    { key: 'DRAIN_GAS_NODE', title: '引流液与气腹吸收', shortTitle: '引流/气腹', category: 'discrete_episodes', unit: 'mL', decimals: 0, chartMode: 'dots', discrete: true, changeMode: 'abs', color: '#475569', ctcaeTerm: null, note: '离散临床节点（不连折线）：记录 24h 引流量、性状及 CT 气腹吸收状态' }
  ]

  var TRIAL_STUDIES = [
    {
      nctId: 'NCT05891204',
      title: '腹腔感染及消化道穿孔修补术后 PCT 指导抗感染降阶梯多中心研究',
      conditions: ['Gastrointestinal Perforation', 'Intra-abdominal Infection'],
      studyType: 'INTERVENTIONAL',
      overallStatus: 'RECRUITING',
      hasChinaSite: true,
      healthyVolunteers: false,
      isGiPerforationSpecific: true,
      sourceUrl: 'https://clinicaltrials.gov/study/NCT05891204'
    },
    {
      nctId: 'NCT06014820',
      title: '胃肠术后早期肠内营养（EN）联合短肽配方促进吻合口愈合前瞻性队列研究',
      conditions: ['Postoperative Gastrointestinal Recovery', 'Enteral Nutrition', 'Stoma'],
      studyType: 'OBSERVATIONAL',
      overallStatus: 'RECRUITING',
      hasChinaSite: true,
      healthyVolunteers: false,
      isGiPerforationSpecific: true,
      sourceUrl: 'https://clinicaltrials.gov/study/NCT06014820'
    },
    {
      nctId: 'NCT06127450',
      title: '贝伐珠单抗联合化疗用于晚期结直肠癌维持治疗 II 期临床试验',
      conditions: ['Colorectal Cancer', 'Bevacizumab'],
      studyType: 'INTERVENTIONAL',
      overallStatus: 'RECRUITING',
      hasChinaSite: false,
      healthyVolunteers: false,
      sourceUrl: 'https://clinicaltrials.gov/study/NCT06127450'
    },
    {
      nctId: 'NCT05944310',
      title: 'Healthy Volunteer Phase 1 Pharmacokinetic Study of Oral GI Motility Agent',
      conditions: ['Healthy Volunteers'],
      studyType: 'INTERVENTIONAL',
      overallStatus: 'RECRUITING',
      hasChinaSite: true,
      healthyVolunteers: true,
      sourceUrl: 'https://clinicaltrials.gov/study/NCT05944310'
    },
    {
      nctId: 'NCT06088912',
      title: 'Preventive Vaccine Immunogenicity Trial in Healthy Adults',
      conditions: ['Healthy Subjects', 'Preventive Vaccine'],
      studyType: 'INTERVENTIONAL',
      overallStatus: 'RECRUITING',
      hasChinaSite: false,
      healthyVolunteers: true,
      primaryPurpose: 'PREVENTION',
      sourceUrl: 'https://clinicaltrials.gov/study/NCT06088912'
    }
  ]

  var profiles = [
    {
      id: 'gip-a',
      name: '陈明远（示例）',
      ageYears: 59,
      tag: '结直肠癌 · 贝伐珠单抗穿孔术后急性期',
      headline: '59岁男性，乙状结肠癌伴肝转移，贝伐珠单抗+FOLFOX 第4周期后第11天突发刀割样下腹痛伴板状腹；CT提示膈下及乙状结肠旁游离气体，已行急诊穿孔修补+腹腔冲洗引流，永久停用贝伐珠单抗。',
      primaryTumorText: '乙状结肠癌伴肝转移；近90天方案：贝伐珠单抗 + FOLFOX 第4周期（末次贝伐珠单抗距穿孔 11 天）',
      anchorDate: '2026-11-18',
      anchorLabel: '穿孔急诊修补术日（Day 0）',
      actionPlan: '【急诊外科/肿瘤科原话照录】1) 术后持续 NPO 禁食水及胃肠减压至肠鸣音恢复且复查气腹明显吸收；2) 静脉美罗培南抗感染，监测 WBC/PCT/乳酸趋势；3) 永久停用贝伐珠单抗，后续严禁重启任何抗血管生成靶向药。',
      dashKeys: ['LACTATE', 'PCT', 'CRP', 'ALB'],
      isDemo: true,
      episodes: [
        {
          episodeDate: '2026-11-18',
          onsetAt: '2026-11-18 03:20',
          npoStartedAt: '2026-11-18 03:45',
          ngTubePlacedAt: '2026-11-18 04:30',
          surgicalConsultAt: '2026-11-18 05:10',
          painNatureVerbatim: '突发下腹刀割样剧痛并迅速波及全腹，NRS 9 分',
          peritonealSignsVerbatim: '急诊查体：板状腹，全腹压痛、反跳痛明显，肠鸣音消失',
          imagingFreegasVerbatim: '立位腹平片及腹部CT：膈下新月形游离气体、乙状结肠旁肠壁外游离气体及盆腹腔游离积液',
          antiAngiogenicDrug: '贝伐珠单抗（Bevacizumab）',
          lastAntiAngioDate: '2026-11-07',
          daysSinceLastDose: 11,
          npoRedlineNote: '已触发红线1：立即 NPO 绝对禁食禁水 + 留置鼻胃管减压，未自行使用泻药或止痛药',
          washoutRedlineNote: '已触发红线2：末次贝伐珠单抗距穿孔 11 天（<28天），穿孔后永久停用抗血管生成药',
          org: '示例市肿瘤医院急诊外科',
          note: 'Day 0 行急诊开腹乙状结肠穿孔修补 + 腹腔冲洗引流术'
        }
      ],
      treatments: [
        { courseKind: 'npo_ng', title: 'NPO+NG管减压', regimenText: '绝对禁食禁水（NPO）+ 鼻胃管持续负压胃肠减压', startDate: '2026-11-18', endDate: '2026-11-26', doseCount: 8, cycleLabel: 'Day 0–8', safetyNote: 'Day 8 气腹吸收后拔除胃管试饮清流质', statusText: '已拔管', org: '示例市肿瘤医院胃肠外科' },
        { courseKind: 'abx_broad', title: '美罗培南抗感染', regimenText: '美罗培南 1.0g q8h IV（覆盖 G- 与厌氧菌）', startDate: '2026-11-18', endDate: '2026-11-28', doseCount: 10, cycleLabel: 'Day 0–10', safetyNote: 'PCT 自 4.80 降至 0.38 ng/mL', statusText: '进行中', org: '示例市肿瘤医院胃肠外科' },
        { courseKind: 'surgery_repair', title: '急诊穿孔修补术', regimenText: '开腹乙状结肠穿孔修补 + 大网膜覆盖 + 双套管腹腔冲洗引流', startDate: '2026-11-18', endDate: '2026-11-18', doseCount: 1, cycleLabel: 'Day 0', safetyNote: '永久停用贝伐珠单抗已标记', statusText: '已完成', org: '示例市肿瘤医院胃肠外科' },
        { courseKind: 'nutrition_tpn_en', title: 'TPN→EN过渡', regimenText: '全肠外营养（TPN）支持，Day 8 起试行少量温开水/短肽型 EN 过渡', startDate: '2026-11-19', endDate: '2026-11-28', doseCount: 9, cycleLabel: 'Day 1–10', safetyNote: 'Alb 最低 28.5 回升至 33.4 g/L', statusText: '过渡中', org: '示例市肿瘤医院营养科' }
      ],
      labs: [
        { metricKey: 'WBC', date: '2026-11-18', carePhase: '急性穿孔术后', value: 15.8, unit: '×10⁹/L', refLow: 3.5, refHigh: 9.5, method: '静脉血常规', org: '示例市肿瘤医院' },
        { metricKey: 'WBC', date: '2026-11-20', carePhase: '广谱抗感染期', value: 13.4, unit: '×10⁹/L', refLow: 3.5, refHigh: 9.5, method: '静脉血常规', org: '示例市肿瘤医院' },
        { metricKey: 'WBC', date: '2026-11-24', carePhase: '广谱抗感染期', value: 10.6, unit: '×10⁹/L', refLow: 3.5, refHigh: 9.5, method: '静脉血常规', org: '示例市肿瘤医院' },
        { metricKey: 'WBC', date: '2026-11-28', carePhase: 'TPN向EN过渡期', value: 8.2, unit: '×10⁹/L', refLow: 3.5, refHigh: 9.5, method: '静脉血常规', org: '示例市肿瘤医院' },
        { metricKey: 'ANC', date: '2026-11-18', carePhase: '急性穿孔术后', value: 13.6, unit: '×10⁹/L', refLow: 1.8, refHigh: 6.3, method: '静脉血常规', org: '示例市肿瘤医院' },
        { metricKey: 'ANC', date: '2026-11-20', carePhase: '广谱抗感染期', value: 11.2, unit: '×10⁹/L', refLow: 1.8, refHigh: 6.3, method: '静脉血常规', org: '示例市肿瘤医院' },
        { metricKey: 'ANC', date: '2026-11-24', carePhase: '广谱抗感染期', value: 8.4, unit: '×10⁹/L', refLow: 1.8, refHigh: 6.3, method: '静脉血常规', org: '示例市肿瘤医院' },
        { metricKey: 'ANC', date: '2026-11-28', carePhase: 'TPN向EN过渡期', value: 5.9, unit: '×10⁹/L', refLow: 1.8, refHigh: 6.3, method: '静脉血常规', org: '示例市肿瘤医院' },
        { metricKey: 'PCT', date: '2026-11-18', carePhase: '急性穿孔术后', value: 4.80, unit: 'ng/mL', refLow: 0, refHigh: 0.05, method: '化学发光法', org: '示例市肿瘤医院' },
        { metricKey: 'PCT', date: '2026-11-20', carePhase: '广谱抗感染期', value: 3.10, unit: 'ng/mL', refLow: 0, refHigh: 0.05, method: '化学发光法', org: '示例市肿瘤医院' },
        { metricKey: 'PCT', date: '2026-11-24', carePhase: '广谱抗感染期', value: 1.25, unit: 'ng/mL', refLow: 0, refHigh: 0.05, method: '化学发光法', org: '示例市肿瘤医院' },
        { metricKey: 'PCT', date: '2026-11-28', carePhase: 'TPN向EN过渡期', value: 0.38, unit: 'ng/mL', refLow: 0, refHigh: 0.05, method: '化学发光法', org: '示例市肿瘤医院' },
        { metricKey: 'CRP', date: '2026-11-18', carePhase: '急性穿孔术后', value: 168.0, unit: 'mg/L', refLow: 0, refHigh: 10, method: '免疫比浊法', org: '示例市肿瘤医院' },
        { metricKey: 'CRP', date: '2026-11-20', carePhase: '广谱抗感染期', value: 132.0, unit: 'mg/L', refLow: 0, refHigh: 10, method: '免疫比浊法', org: '示例市肿瘤医院' },
        { metricKey: 'CRP', date: '2026-11-24', carePhase: '广谱抗感染期', value: 74.0, unit: 'mg/L', refLow: 0, refHigh: 10, method: '免疫比浊法', org: '示例市肿瘤医院' },
        { metricKey: 'CRP', date: '2026-11-28', carePhase: 'TPN向EN过渡期', value: 28.0, unit: 'mg/L', refLow: 0, refHigh: 10, method: '免疫比浊法', org: '示例市肿瘤医院' },
        { metricKey: 'LACTATE', date: '2026-11-18', carePhase: '急性穿孔术后', value: 3.6, unit: 'mmol/L', refLow: 0.5, refHigh: 1.6, method: '动脉血气分析', org: '示例市肿瘤医院' },
        { metricKey: 'LACTATE', date: '2026-11-20', carePhase: '广谱抗感染期', value: 2.4, unit: 'mmol/L', refLow: 0.5, refHigh: 1.6, method: '动脉血气分析', org: '示例市肿瘤医院' },
        { metricKey: 'LACTATE', date: '2026-11-24', carePhase: '广谱抗感染期', value: 1.5, unit: 'mmol/L', refLow: 0.5, refHigh: 1.6, method: '动脉血气分析', org: '示例市肿瘤医院' },
        { metricKey: 'LACTATE', date: '2026-11-28', carePhase: 'TPN向EN过渡期', value: 1.1, unit: 'mmol/L', refLow: 0.5, refHigh: 1.6, method: '动脉血气分析', org: '示例市肿瘤医院' },
        { metricKey: 'HB', date: '2026-11-18', carePhase: '急性穿孔术后', value: 118, unit: 'g/L', refLow: 130, refHigh: 175, method: '静脉血常规', org: '示例市肿瘤医院' },
        { metricKey: 'HB', date: '2026-11-20', carePhase: '广谱抗感染期', value: 106, unit: 'g/L', refLow: 130, refHigh: 175, method: '静脉血常规', org: '示例市肿瘤医院' },
        { metricKey: 'HB', date: '2026-11-24', carePhase: '广谱抗感染期', value: 108, unit: 'g/L', refLow: 130, refHigh: 175, method: '静脉血常规', org: '示例市肿瘤医院' },
        { metricKey: 'HB', date: '2026-11-28', carePhase: 'TPN向EN过渡期', value: 112, unit: 'g/L', refLow: 130, refHigh: 175, method: '静脉血常规', org: '示例市肿瘤医院' },
        { metricKey: 'ALB', date: '2026-11-18', carePhase: '急性穿孔术后', value: 34.0, unit: 'g/L', refLow: 40, refHigh: 55, method: '生化检测', org: '示例市肿瘤医院' },
        { metricKey: 'ALB', date: '2026-11-20', carePhase: '广谱抗感染期', value: 28.5, unit: 'g/L', refLow: 40, refHigh: 55, method: '生化检测', org: '示例市肿瘤医院' },
        { metricKey: 'ALB', date: '2026-11-24', carePhase: '广谱抗感染期', value: 30.2, unit: 'g/L', refLow: 40, refHigh: 55, method: '生化检测', org: '示例市肿瘤医院' },
        { metricKey: 'ALB', date: '2026-11-28', carePhase: 'TPN向EN过渡期', value: 33.4, unit: 'g/L', refLow: 40, refHigh: 55, method: '生化检测', org: '示例市肿瘤医院' },
        { metricKey: 'PAIN_NRS', date: '2026-11-18', carePhase: '急性穿孔术后', value: 9, valueText: '刀割样剧痛伴板状腹', unit: '分', refLow: 0, refHigh: 3, method: 'NRS评分', org: '急诊外科' },
        { metricKey: 'PAIN_NRS', date: '2026-11-19', carePhase: '急性穿孔术后', value: 5, valueText: '术后切口痛', unit: '分', refLow: 0, refHigh: 3, method: 'NRS评分', org: '胃肠外科' },
        { metricKey: 'PAIN_NRS', date: '2026-11-22', carePhase: '广谱抗感染期', value: 3, valueText: '轻度隐痛', unit: '分', refLow: 0, refHigh: 3, method: 'NRS评分', org: '胃肠外科' },
        { metricKey: 'PAIN_NRS', date: '2026-11-26', carePhase: 'TPN向EN过渡期', value: 1, valueText: '偶发轻微不适', unit: '分', refLow: 0, refHigh: 3, method: 'NRS评分', org: '胃肠外科' },
        { metricKey: 'DRAIN_GAS_NODE', date: '2026-11-18', carePhase: '急性穿孔术后', value: 260, valueText: '腹腔引流液浑浊脓性', unit: 'mL', method: '引流计量', org: '胃肠外科' },
        { metricKey: 'DRAIN_GAS_NODE', date: '2026-11-21', carePhase: '广谱抗感染期', value: 110, valueText: '腹腔引流液淡血性', unit: 'mL', method: '引流计量', org: '胃肠外科' },
        { metricKey: 'DRAIN_GAS_NODE', date: '2026-11-24', carePhase: '广谱抗感染期', value: 35, valueText: '引流液清亮，CT示膈下气腹明显吸收', unit: 'mL', method: 'CT+引流计量', org: '胃肠外科' },
        { metricKey: 'DRAIN_GAS_NODE', date: '2026-11-26', carePhase: 'TPN向EN过渡期', value: 10, valueText: '拔除鼻胃管，试饮清流质', unit: 'mL', method: '临床节点', org: '胃肠外科' }
      ],
      meds: [
        { name: '美罗培南（Meropenem）', schedule: '1.0g IV q8h（覆盖革兰阴性菌及厌氧菌）', since: '2026-11-18', note: '结合 PCT 趋势评估降阶梯' },
        { name: '贝伐珠单抗（已永久停用）', schedule: '永久停药 · 严禁重启（穿孔红线锁定）', since: '2026-11-07', note: '末次给药 2026-11-07，发生穿孔后永久停用' },
        { name: '奥美拉唑钠', schedule: '40mg IV q12h 抑酸护胃', since: '2026-11-18', note: '术后应激性溃疡及吻合口保护' }
      ],
      visitPrep: [
        { kind: 'redline', content: '确认病历与肿瘤科系统已永久锁定「贝伐珠单抗/抗血管生成药永久停用」标记', sourceRef: '抗血管生成永久停用红线', selectedForExport: true, addedOn: '2026-11-18' },
        { kind: 'question', content: '当前 PCT 降至 0.38 ng/mL 且气腹已吸收，静脉美罗培南何时可评估降阶梯或停药？', sourceRef: 'PCT/CRP趋势', selectedForExport: true, addedOn: '2026-11-28' },
        { kind: 'checklist', content: '短肽型肠内营养（EN）耐受后，何时可逐步减停 TPN 并过渡至低渣半流质？', sourceRef: 'TPN→EN过渡', selectedForExport: true, addedOn: '2026-11-28' }
      ],
      feelings: [
        { kind: 'pain_fear', notedOn: '2026-11-18', topic: '突发剧痛恐慌', body: '凌晨腹痛像刀割一样，幸好家属记住医生说的不能吃止痛药也不能喝水，直接打120去急诊。', author: '患者自述', private: true },
        { kind: 'family', notedOn: '2026-11-24', topic: '禁食焦虑与照护压力', body: '连续禁食插胃管很口渴，但看到引流液变清、气腹吸收心里踏实了些。（本条仅本人可见）', author: '家属记录', private: true }
      ],
      reports: [
        { reportKey: 'RPT-CT-1118', title: '急诊立位腹平片及全腹 CT 平扫', kind: '立位腹平片/腹部CT', reportedOn: '2026-11-18', sourceState: '原件已登记', keyFinding: '膈下新月形游离气体、乙状结肠旁肠壁外游离气体及盆腹腔游离积液' },
        { reportKey: 'RPT-CT-1124', title: '术后第 6 天全腹 CT 复查', kind: '立位腹平片/腹部CT', reportedOn: '2026-11-24', sourceState: '原件已登记', keyFinding: '膈下游离气体较前明显吸收，腹腔积液减少，未见新发脓肿' }
      ],
      docs: [
        { name: '2026-11-18 急诊手术记录与腹水培养单.pdf', docType: '手术与微生物原件', docDate: '2026-11-18', state: '已核对' },
        { name: '2026-11-24 术后复查CT报告单.pdf', docType: '影像原件', docDate: '2026-11-24', state: '已登记' }
      ],
      hospitals: [
        { name: '示例市肿瘤医院', dept: '胃肠外科 / 急诊外科', contact: '住院部 3 号楼 8 层' }
      ],
      savedTrials: []
    },
    {
      id: 'gip-b',
      name: '林婉清（示例）',
      ageYears: 47,
      tag: '胃弥漫大B细胞淋巴瘤 · 造瘘术后营养过渡期',
      headline: '47岁女性，原发胃 DLBCL 接受 R-CHOP 第1周期后第9天肿瘤快速退缩致胃窦穿孔，已行急诊胃穿孔修补+空肠营养造瘘；现术后第14–42天恢复期，已停用 TPN 过渡至全量 EN 与低渣半流质，进入造口还纳 MDT 评估。',
      primaryTumorText: '原发胃弥漫大 B 细胞淋巴瘤（DLBCL）；R-CHOP 第1周期后第9天肿瘤退缩穿孔（无抗血管生成用药史）',
      anchorDate: '2026-10-17',
      anchorLabel: '胃穿孔修补+造瘘术日（现术后 D42）',
      actionPlan: '【胃肠外科/血液肿瘤科 MDT 原话照录】1) 水溶性造影确认胃壁连续性完整无渗漏；2) 维持全量 EN 联合低渣半流质使 Alb 稳步回升至 ≥38 g/L；3) 造口还纳及后续淋巴瘤治疗时机由外科与血液科 MDT 联合确认。',
      dashKeys: ['ALB', 'HB', 'ANC', 'CRP'],
      isDemo: true,
      episodes: [
        {
          episodeDate: '2026-10-17',
          onsetAt: '2026-10-17 19:10',
          npoStartedAt: '2026-10-17 19:20',
          ngTubePlacedAt: '2026-10-17 20:15',
          surgicalConsultAt: '2026-10-17 21:00',
          painNatureVerbatim: '上腹部突发持续性撕裂样剧痛，NRS 8 分',
          peritonealSignsVerbatim: '上腹及全腹肌紧张如板状，压痛反跳痛阳性',
          imagingFreegasVerbatim: '腹部CT：胃窦前壁连续性中断，腹腔内及膈下多发游离气体与积液',
          antiAngiogenicDrug: null,
          lastAntiAngioDate: null,
          daysSinceLastDose: null,
          npoRedlineNote: '急性期已严格执行 NPO 禁食禁水 + NG 管胃肠减压',
          washoutRedlineNote: '无抗血管生成用药史；但已锁定既往穿孔病史，未来严禁联合抗血管生成药',
          org: '示例大学附属医院胃肠外科',
          note: '行急诊胃窦穿孔修补 + 空肠造口营养管/保护性造瘘术，现处于术后 D14–D42 恢复期'
        }
      ],
      treatments: [
        { courseKind: 'npo_ng', title: '术后早期NG管拔除', regimenText: '早期已拔除鼻胃管，D22 起经口试饮清流质过渡', startDate: '2026-10-31', endDate: '2026-11-08', doseCount: 8, cycleLabel: 'Post-op D14–22', safetyNote: '无恶心呕吐及腹胀', statusText: '已完成', org: '示例大学附属医院' },
        { courseKind: 'abx_broad', title: '哌拉西林他唑巴坦停药', regimenText: '哌拉西林他唑巴坦 4.5g q8h IV 完成疗程后停药', startDate: '2026-10-31', endDate: '2026-11-05', doseCount: 5, cycleLabel: 'Post-op D14–19', safetyNote: '腹水培养阴性，PCT <0.2 ng/mL', statusText: '已完成', org: '示例大学附属医院' },
        { courseKind: 'surgery_repair', title: '造影复查与还纳MDT', regimenText: 'D35 上消化道水溶性造影无渗漏；D40 造口还纳 MDT 评估', startDate: '2026-11-21', endDate: '2026-11-28', doseCount: 1, cycleLabel: 'Post-op D35–42', safetyNote: '胃壁连续性完整，待择期还纳', statusText: '评估中', org: '示例大学附属医院' },
        { courseKind: 'nutrition_tpn_en', title: 'TPN停用→全量EN', regimenText: 'D14–21 TPN+短肽EN联合；D22起停用TPN，全量EN+低渣半流质', startDate: '2026-10-31', endDate: '2026-11-28', doseCount: 28, cycleLabel: 'Post-op D14–42', safetyNote: 'Alb 27.8 → 39.2 g/L 稳步回升', statusText: '已过渡至EN', org: '示例大学附属医院营养科' }
      ],
      labs: [
        { metricKey: 'WBC', date: '2026-10-31', carePhase: 'TPN向EN过渡期', value: 2.4, unit: '×10⁹/L', refLow: 3.5, refHigh: 9.5, method: '静脉血常规', org: '示例大学附属医院' },
        { metricKey: 'WBC', date: '2026-11-07', carePhase: 'TPN向EN过渡期', value: 4.1, unit: '×10⁹/L', refLow: 3.5, refHigh: 9.5, method: '静脉血常规', org: '示例大学附属医院' },
        { metricKey: 'WBC', date: '2026-11-18', carePhase: '造口还纳评估期', value: 5.6, unit: '×10⁹/L', refLow: 3.5, refHigh: 9.5, method: '静脉血常规', org: '示例大学附属医院' },
        { metricKey: 'WBC', date: '2026-11-28', carePhase: '造口还纳评估期', value: 6.2, unit: '×10⁹/L', refLow: 3.5, refHigh: 9.5, method: '静脉血常规', org: '示例大学附属医院' },
        { metricKey: 'ANC', date: '2026-10-31', carePhase: 'TPN向EN过渡期', value: 1.1, unit: '×10⁹/L', refLow: 1.8, refHigh: 6.3, method: '静脉血常规', org: '示例大学附属医院' },
        { metricKey: 'ANC', date: '2026-11-07', carePhase: 'TPN向EN过渡期', value: 2.4, unit: '×10⁹/L', refLow: 1.8, refHigh: 6.3, method: '静脉血常规', org: '示例大学附属医院' },
        { metricKey: 'ANC', date: '2026-11-18', carePhase: '造口还纳评估期', value: 3.5, unit: '×10⁹/L', refLow: 1.8, refHigh: 6.3, method: '静脉血常规', org: '示例大学附属医院' },
        { metricKey: 'ANC', date: '2026-11-28', carePhase: '造口还纳评估期', value: 3.9, unit: '×10⁹/L', refLow: 1.8, refHigh: 6.3, method: '静脉血常规', org: '示例大学附属医院' },
        { metricKey: 'PCT', date: '2026-10-31', carePhase: 'TPN向EN过渡期', value: 0.62, unit: 'ng/mL', refLow: 0, refHigh: 0.05, method: '化学发光法', org: '示例大学附属医院' },
        { metricKey: 'PCT', date: '2026-11-07', carePhase: 'TPN向EN过渡期', value: 0.24, unit: 'ng/mL', refLow: 0, refHigh: 0.05, method: '化学发光法', org: '示例大学附属医院' },
        { metricKey: 'PCT', date: '2026-11-18', carePhase: '造口还纳评估期', value: 0.08, unit: 'ng/mL', refLow: 0, refHigh: 0.05, method: '化学发光法', org: '示例大学附属医院' },
        { metricKey: 'PCT', date: '2026-11-28', carePhase: '造口还纳评估期', value: 0.04, unit: 'ng/mL', refLow: 0, refHigh: 0.05, method: '化学发光法', org: '示例大学附属医院' },
        { metricKey: 'CRP', date: '2026-10-31', carePhase: 'TPN向EN过渡期', value: 46.0, unit: 'mg/L', refLow: 0, refHigh: 10, method: '免疫比浊法', org: '示例大学附属医院' },
        { metricKey: 'CRP', date: '2026-11-07', carePhase: 'TPN向EN过渡期', value: 22.0, unit: 'mg/L', refLow: 0, refHigh: 10, method: '免疫比浊法', org: '示例大学附属医院' },
        { metricKey: 'CRP', date: '2026-11-18', carePhase: '造口还纳评估期', value: 9.0, unit: 'mg/L', refLow: 0, refHigh: 10, method: '免疫比浊法', org: '示例大学附属医院' },
        { metricKey: 'CRP', date: '2026-11-28', carePhase: '造口还纳评估期', value: 4.5, unit: 'mg/L', refLow: 0, refHigh: 10, method: '免疫比浊法', org: '示例大学附属医院' },
        { metricKey: 'LACTATE', date: '2026-10-31', carePhase: 'TPN向EN过渡期', value: 1.7, unit: 'mmol/L', refLow: 0.5, refHigh: 1.6, method: '静脉血乳酸', org: '示例大学附属医院' },
        { metricKey: 'LACTATE', date: '2026-11-07', carePhase: 'TPN向EN过渡期', value: 1.3, unit: 'mmol/L', refLow: 0.5, refHigh: 1.6, method: '静脉血乳酸', org: '示例大学附属医院' },
        { metricKey: 'LACTATE', date: '2026-11-18', carePhase: '造口还纳评估期', value: 1.0, unit: 'mmol/L', refLow: 0.5, refHigh: 1.6, method: '静脉血乳酸', org: '示例大学附属医院' },
        { metricKey: 'LACTATE', date: '2026-11-28', carePhase: '造口还纳评估期', value: 0.9, unit: 'mmol/L', refLow: 0.5, refHigh: 1.6, method: '静脉血乳酸', org: '示例大学附属医院' },
        { metricKey: 'HB', date: '2026-10-31', carePhase: 'TPN向EN过渡期', value: 92, unit: 'g/L', refLow: 115, refHigh: 150, method: '静脉血常规', org: '示例大学附属医院' },
        { metricKey: 'HB', date: '2026-11-07', carePhase: 'TPN向EN过渡期', value: 98, unit: 'g/L', refLow: 115, refHigh: 150, method: '静脉血常规', org: '示例大学附属医院' },
        { metricKey: 'HB', date: '2026-11-18', carePhase: '造口还纳评估期', value: 108, unit: 'g/L', refLow: 115, refHigh: 150, method: '静脉血常规', org: '示例大学附属医院' },
        { metricKey: 'HB', date: '2026-11-28', carePhase: '造口还纳评估期', value: 116, unit: 'g/L', refLow: 115, refHigh: 150, method: '静脉血常规', org: '示例大学附属医院' },
        { metricKey: 'ALB', date: '2026-10-31', carePhase: 'TPN向EN过渡期', value: 27.8, unit: 'g/L', refLow: 40, refHigh: 55, method: '生化检测', org: '示例大学附属医院' },
        { metricKey: 'ALB', date: '2026-11-07', carePhase: 'TPN向EN过渡期', value: 31.5, unit: 'g/L', refLow: 40, refHigh: 55, method: '生化检测', org: '示例大学附属医院' },
        { metricKey: 'ALB', date: '2026-11-18', carePhase: '造口还纳评估期', value: 35.8, unit: 'g/L', refLow: 40, refHigh: 55, method: '生化检测', org: '示例大学附属医院' },
        { metricKey: 'ALB', date: '2026-11-28', carePhase: '造口还纳评估期', value: 39.2, unit: 'g/L', refLow: 40, refHigh: 55, method: '生化检测', org: '示例大学附属医院' },
        { metricKey: 'PAIN_NRS', date: '2026-10-31', carePhase: 'TPN向EN过渡期', value: 3, valueText: '切口轻度隐痛', unit: '分', refLow: 0, refHigh: 3, method: 'NRS评分', org: '患者自评' },
        { metricKey: 'PAIN_NRS', date: '2026-11-10', carePhase: 'TPN向EN过渡期', value: 2, valueText: '轻微牵拉感', unit: '分', refLow: 0, refHigh: 3, method: 'NRS评分', org: '患者自评' },
        { metricKey: 'PAIN_NRS', date: '2026-11-21', carePhase: '造口还纳评估期', value: 1, valueText: '基本无痛', unit: '分', refLow: 0, refHigh: 3, method: 'NRS评分', org: '患者自评' },
        { metricKey: 'PAIN_NRS', date: '2026-11-28', carePhase: '造口还纳评估期', value: 0, valueText: '无腹痛', unit: '分', refLow: 0, refHigh: 3, method: 'NRS评分', org: '患者自评' },
        { metricKey: 'DRAIN_GAS_NODE', date: '2026-10-31', carePhase: 'TPN向EN过渡期', value: 25, valueText: '腹腔引流液淡黄清亮', unit: 'mL', method: '引流计量', org: '胃肠外科' },
        { metricKey: 'DRAIN_GAS_NODE', date: '2026-11-04', carePhase: 'TPN向EN过渡期', value: 0, valueText: '拔除腹腔引流管，CT提示气腹完全吸收', unit: 'mL', method: 'CT+临床节点', org: '胃肠外科' },
        { metricKey: 'DRAIN_GAS_NODE', date: '2026-11-21', carePhase: '造口还纳评估期', value: 0, valueText: '水溶性造影提示胃壁连续性完整无渗漏', unit: 'mL', method: '消化道造影', org: '影像科' }
      ],
      meds: [
        { name: '短肽型肠内营养粉剂（EN）', schedule: '经口分次冲服 + 空肠造口管补充，日供能 1500 kcal', since: '2026-10-31', note: 'D22 起已完全停用 TPN' },
        { name: '艾司奥美拉唑肠溶片', schedule: '20mg PO qd 餐前', since: '2026-11-08', note: '胃壁修补术后黏膜保护' }
      ],
      visitPrep: [
        { kind: 'question', content: '水溶性造影未见渗漏且 Alb 已达 39.2 g/L，什么时候可以安排空肠造口还纳术？', sourceRef: '造口还纳MDT评估', selectedForExport: true, addedOn: '2026-11-28' },
        { kind: 'checklist', content: '后续胃 DLBCL 淋巴瘤系统治疗重启时，如何兼顾胃壁愈合与化疗剂量调整？', sourceRef: '肿瘤内科/胃肠外科MDT', selectedForExport: true, addedOn: '2026-11-28' }
      ],
      feelings: [
        { kind: 'stoma_care', notedOn: '2026-11-05', topic: '造口护理担忧', body: '刚开始换造口袋总怕漏液刺激皮肤，护士教了两次后现在已经能自己熟练处理了。', author: '患者自述', private: true }
      ],
      reports: [
        { reportKey: 'RPT-CT-1104', title: '术后第 18 天腹部 CT 复查', kind: '立位腹平片/腹部CT', reportedOn: '2026-11-04', sourceState: '原件已登记', keyFinding: '腹腔游离气体完全吸收，未见包裹性积液或脓肿' },
        { reportKey: 'RPT-CONTRAST-1121', title: '术后第 35 天上消化道水溶性造影', kind: '造影复查', reportedOn: '2026-11-21', sourceState: '原件已登记', keyFinding: '造影剂通过顺畅，胃窦修补处连续性完整，未见造影剂外漏' }
      ],
      docs: [
        { name: '2026-11-04 气腹完全吸收复查CT.pdf', docType: '影像原件', docDate: '2026-11-04', state: '已核对' },
        { name: '2026-11-21 上消化道水溶性造影报告.pdf', docType: '造影原件', docDate: '2026-11-21', state: '已核对' }
      ],
      hospitals: [
        { name: '示例大学附属医院', dept: '胃肠外科 / 血液肿瘤科', contact: '外科大楼 12 层' }
      ],
      savedTrials: []
    }
  ]

  /* v0.2.0：应急医院分组、四大穿孔干预路径、演示档案的应急医院与统一评分输入（虚构合成，未经临床审核） */
  var EMERGENCY_HOSPITAL_GROUPS = [
    { key: 'gi_surg_er', label: '胃肠急诊外科 24h 手术组' },
    { key: 'interv_drain', label: '介入穿刺引流组' },
    { key: 'icu_sepsis', label: '外科重症 ICU 与 TPN 组' }
  ]

  var GIP_INTERVENTION_PATHWAYS = [
    {
      key: 'EMERGENCY_SURGERY',
      title: '急诊剖腹/腹腔镜穿孔修补与造口',
      subtitle: '弥漫性腹膜炎、血流动力学不稳或保守/内镜失败时的确定性手术路径',
      badge: '确定性手术路径',
      linkedGroup: 'gi_surg_er',
      dims: {
        indication: '板状腹/弥漫性腹膜炎伴游离气体、休克倾向、内镜或引流失败；由外科团队判定术式（修补/切除/造口）',
        contraindication: '由外科与麻醉团队评估；抗血管生成药近期使用（洗脱窗内）提示愈合与出血风险，须如实告知',
        objectiveThreshold: 'Boey 命中项越多围术期风险越高（休克 SBP<90、延迟>24h、合并症）；乳酸 ≥4.0 提示重度低灌注',
        nutritionNpoRule: '术前绝对 NPO、禁灌肠与泻药；术后持续 NPO + 胃肠减压，TPN 过渡 EN 由团队决定',
        durationWindow: '确诊后尽快（常以数小时内为目标，以外科决定为准）；术后住院与造口还纳窗口另行评估',
        monitoringKey: 'SBP/心率、乳酸、WBC/PCT、引流量与性状、腹部体征、吻合口/修补口渗漏征象'
      },
      reminders: [
        '突发剧烈腹痛伴板状腹时立即拨打 120，途中严禁进食进水、严禁灌肠或服泻药',
        '到院即出示抗血管生成药名称与末次给药日期（急诊接手卡可复制）'
      ],
      doctorQuestions: [
        '本次采用修补还是切除/造口？造口预计何时评估还纳？',
        '抗血管生成药洗脱窗内手术，对愈合与出血的额外风险如何管理？'
      ]
    },
    {
      key: 'ENDOSCOPIC_OTSC_STENT',
      title: '内镜 OTSC 金属夹 / 覆膜支架封堵',
      subtitle: '小穿孔、内镜术中/术后即时发现或局限性穿孔的微创封堵路径',
      badge: '微创封堵路径',
      linkedGroup: 'gi_surg_er',
      dims: {
        indication: '内镜操作相关或边缘整齐的小穿孔、腹腔污染局限、血流动力学稳定；须有外科备援',
        contraindication: '弥漫性腹膜炎、休克、大穿孔或组织严重水肿坏死；封堵失败须立即转外科手术',
        objectiveThreshold: '生命体征稳定、乳酸/PCT 下降趋势；封堵后复查造影或 CT 对照渗漏',
        nutritionNpoRule: '封堵后仍绝对 NPO + 胃肠减压，何时试饮水由内镜/外科团队决定，不自行尝试',
        durationWindow: '越早封堵成功率越高；覆膜支架通常数周后取出，由内镜团队安排',
        monitoringKey: '腹痛与腹膜刺激征变化、体温、WBC/PCT、复查影像渗漏、支架移位与再狭窄'
      },
      reminders: [
        '封堵后出现腹痛加重、发热或板状腹，视为封堵失败信号，立即联系医院',
        '送医对象须同时具备内镜封堵与外科备援能力（防送错医院门禁）'
      ],
      doctorQuestions: [
        '我的穿孔大小与位置是否适合 OTSC/支架？失败后的转手术预案是什么？',
        '支架何时取出？取出前后的饮食与随访如何安排？'
      ]
    },
    {
      key: 'PERCUTANEOUS_DRAIN_NPO',
      title: '超声/CT 引导腹腔引流 + 绝对 NPO 保守',
      subtitle: '局限性脓肿或高手术风险者的引流与保守治疗路径',
      badge: '引流保守路径',
      linkedGroup: 'interv_drain',
      dims: {
        indication: '局限性腹腔积液/脓肿、包裹性穿孔，或手术风险极高且腹膜炎局限、无弥漫征象',
        contraindication: '弥漫性腹膜炎、进行性休克、无安全穿刺路径；保守期间恶化须立即转手术',
        objectiveThreshold: 'qSOFA ≥2 或乳酸持续升高提示保守失败风险；引流液量与性状（脓性/肠液）追踪',
        nutritionNpoRule: '绝对 NPO + 胃肠减压 + 广谱抗感染（覆盖 G⁻/厌氧菌）+ 早期 TPN；禁灌肠与泻药',
        durationWindow: '引流管通常留置至引流量低且影像脓腔闭合，具体由介入/外科团队决定',
        monitoringKey: '引流量与性状、体温、WBC/PCT/CRP、腹部体征、复查超声/CT'
      },
      reminders: [
        '引流管固定与引流量每日记录；出现引流液变浑浊/粪样或突发腹痛加重立即就医',
        '保守期间不要自行进食进水，包括少量饮水与口服药，除非医生明确许可'
      ],
      doctorQuestions: [
        '引流后几天未改善需要转手术？转手术的客观指标是什么？',
        '何时可以从 TPN 过渡到肠内营养？'
      ]
    },
    {
      key: 'ANTI_VEGF_WASHOUT',
      title: '抗血管生成药永久停用与 ≥28 天洗脱窗',
      subtitle: '贝伐珠单抗等抗血管生成药相关穿孔的用药红线与洗脱期管理',
      badge: '红线二 · 永久停用',
      linkedGroup: 'icu_sepsis',
      dims: {
        indication: '抗血管生成药（贝伐珠单抗、阿帕替尼、安罗替尼等）治疗期间或停药后不久发生消化道穿孔',
        contraindication: '穿孔后原则上永久停用同类药物，严禁自行重启；后续抗肿瘤方案由肿瘤科 MDT 重新制定',
        objectiveThreshold: '末次给药距今 <28 天：洗脱窗内预警（愈合/出血风险高）；≥28 天：窗已过，但仍永久停用',
        nutritionNpoRule: '洗脱期愈合依赖营养：TPN→EN 过渡与白蛋白监测，营养方案由营养科/外科决定',
        durationWindow: '洗脱窗常以 ≥28 天为参考（因药物半衰期不同，以医生判断为准）；停用本身无时限',
        monitoringKey: '末次给药日期、洗脱天数、白蛋白/Hb、伤口与造口愈合、感染指标'
      },
      reminders: [
        '就诊任何科室均需主动告知「曾因抗血管生成药穿孔，已永久停用」',
        '洗脱窗内如需手术或有创操作，须让手术团队知晓末次给药日期'
      ],
      doctorQuestions: [
        '我的末次给药日期与洗脱窗如何计算？未来是否可选其他类型抗肿瘤药？',
        '洗脱期内的营养与愈合监测计划是什么？'
      ]
    }
  ]

  profiles[0].emergencyHospitals = [
    { id: 'eh-a-1', group: 'gi_surg_er', rank: 1, name: '示范中心医院（胃肠急诊外科）', dept: '胃肠外科急诊 / 24h 手术组', doctor: '周明远 主任', phone: '010-81001401', distanceKm: 3.6, capabilityVerified: true, note: '24h 急诊手术室与腹腔镜修补，抗血管生成药相关穿孔经验' },
    { id: 'eh-a-2', group: 'gi_surg_er', rank: 2, name: '市第一人民医院东院', dept: '普外科急诊', doctor: '何磊 副主任', phone: '010-81002409', distanceKm: 6.9, capabilityVerified: true, note: '急诊绿色通道；内镜 OTSC 与外科同院备援' },
    { id: 'eh-a-3', group: 'gi_surg_er', rank: 3, name: '区人民医院急诊科', dept: '急诊科', doctor: '王磊 医生', phone: '010-81003417', distanceKm: 2.0, capabilityVerified: false, note: '距家最近，24h 手术能力待核实' },
    { id: 'eh-a-4', group: 'interv_drain', rank: 1, name: '示范中心医院介入科', dept: '介入放射科', doctor: '陈莉 主任', phone: '010-81001455', distanceKm: 3.6, capabilityVerified: true, note: '超声/CT 引导腹腔穿刺引流，夜间有值班' },
    { id: 'eh-a-5', group: 'interv_drain', rank: 2, name: '市第一人民医院东院介入科', dept: '介入科', doctor: '赵凯 副主任', phone: '010-81002455', distanceKm: 6.9, capabilityVerified: false, note: '夜间引流能力待核实' },
    { id: 'eh-a-6', group: 'icu_sepsis', rank: 1, name: '示范中心医院外科 ICU', dept: '外科重症医学科 / 营养支持', doctor: '孙敏 主任', phone: '010-81001488', distanceKm: 3.6, capabilityVerified: true, note: '脓毒症集束化治疗 + 全肠外营养（TPN）团队' }
  ]
  profiles[0].scoreInputs = {
    date: '2026-11-18', sbp: 86, delayHours: 30, comorbid: '1', rr: 24, consciousness: '0', temp: 38.6,
    wbc: 15.2, pct: 3.4, lactate: 4.1, npoDone: '1', enemaAvoided: '1', daysSinceAntiVegf: 15
  }

  profiles[1].emergencyHospitals = [
    { id: 'eh-b-1', group: 'gi_surg_er', rank: 1, name: '示范大学附属医院急诊外科', dept: '胃肠外科 / 造口门诊', doctor: '林海 主任', phone: '010-81005401', distanceKm: 4.3, capabilityVerified: true, note: '造口并发症与再穿孔 24h 手术' },
    { id: 'eh-b-2', group: 'gi_surg_er', rank: 2, name: '市肿瘤医院急诊科', dept: '急诊科', doctor: '何静 副主任', phone: '010-81006409', distanceKm: 7.6, capabilityVerified: false, note: '手术备援能力待核实' },
    { id: 'eh-b-3', group: 'interv_drain', rank: 1, name: '示范大学附属医院介入科', dept: '介入科', doctor: '徐明 主任', phone: '010-81005455', distanceKm: 4.3, capabilityVerified: true, note: 'CT 引导引流' },
    { id: 'eh-b-4', group: 'icu_sepsis', rank: 1, name: '示范大学附属医院外科 ICU', dept: '外科 ICU', doctor: '蒋红 副主任', phone: '010-81005488', distanceKm: 4.3, capabilityVerified: true, note: 'TPN 与 EN 过渡营养团队' }
  ]
  profiles[1].scoreInputs = {
    date: '2026-11-28', sbp: 124, delayHours: '', comorbid: '0', rr: 16, consciousness: '0', temp: 36.8,
    wbc: 6.8, pct: 0.12, lactate: 0.9, npoDone: '0', enemaAvoided: '1', daysSinceAntiVegf: 210
  }

  global.DEMO_DATA = {
    TODAY: TODAY,
    METRIC_GROUPS: METRIC_GROUPS,
    METRIC_DEFS: METRIC_DEFS,
    TRIAL_STUDIES: TRIAL_STUDIES,
    EMERGENCY_HOSPITAL_GROUPS: EMERGENCY_HOSPITAL_GROUPS,
    GIP_INTERVENTION_PATHWAYS: GIP_INTERVENTION_PATHWAYS,
    profiles: profiles
  }
})(window)
