/* 疾病概要（消化道穿孔 GI Perforation · 小护胃宝 GiPerfPal · CX-009）
 * 四段固定顺序：definition → evidence → landscape → trend
 * 仅陈述公开指南与实采事实，不作诊断或个体推荐。 */
window.DISEASE_PRIMER = {
  disease: '消化道穿孔（GI Perforation）',
  brand: '小护胃宝 GiPerfPal',
  updated: '2026-11-28',
  disclaimer: '本概要基于 WSES 2020/2021 腹腔感染与胃肠道穿孔指南、ESGE 2020 恶性结直肠梗阻支架指南、SIS 指南及 FDA 贝伐珠单抗说明书撰写（当前 0 患者访谈 · 0 临床审核），仅供患者及照护者急诊识别与外科/肿瘤科 MDT 沟通准备，不构成诊断、手术时机裁定或个体化用药推荐。',
  sections: [
    {
      id: 'definition',
      title: '1. 定义',
      intro: '消化道穿孔是指食管、胃、十二指肠、小肠或结直肠壁全层破溃，导致胃肠内容物与气体漏入腹腔或纵隔引发急性腹膜炎的危重急腹症。在肿瘤领域，常见于抗血管生成靶向治疗期、消化道淋巴瘤/胃肠癌免疫化疗肿瘤快速退缩期及内镜自膨式金属支架（SEMS）置入术后。',
      points: [
        '高危病因谱：包括抗血管生成药物（贝伐珠单抗、雷莫西尤单抗、阿帕替尼、仑伐替尼等 VEGFR 通路抑制剂）诱发微血管缺血穿孔；胃/肠弥漫大 B 细胞淋巴瘤（DLBCL）R-CHOP 等治疗后肿瘤溶解退缩致全层破溃；以及结直肠/幽门支架置入（尤其与抗血管生成药联用）导致的机械压迫缺血穿孔。',
        '双安全红线：① 疑似穿孔立即执行绝对禁食禁水（NPO）、严禁自行灌肠或服用泻药、严禁居家自服止痛药掩盖板状腹体征，立即急诊外科留置鼻胃管减压；② 一旦发生抗血管生成药物相关穿孔，必须永久停用且严禁重启；无穿孔史患者拟行择期腹部手术或造口还纳术前，须严守末次抗血管生成给药 ≥28 天洗脱窗。',
        '急性期客观记录：突发刀割样剧痛精确时间、查体板状腹/压痛反跳痛原文、立位腹平片或腹部 CT 关于「膈下游离气体 / 肠壁外游离气体」的放射科报告原话。'
      ],
      sources: [
        {
          org: 'WSES',
          doc: 'WSES/GAIS/SIS-E/WSIS/AAST global clinical pathways for patients with intra-abdominal infections',
          version: 'WJES 2021',
          original: true,
          kind: 'fulltext',
          url: 'https://pubmed.ncbi.nlm.nih.gov/34563232/',
          note: 'WSES 2021 腹腔感染与胃肠道穿孔全球临床路径指南官方 PubMed 索引'
        },
        {
          org: 'WSES',
          doc: 'Perforated and bleeding peptic ulcer: WSES guidelines',
          version: 'WJES 2020',
          original: true,
          kind: 'fulltext',
          url: 'https://pubmed.ncbi.nlm.nih.gov/31921329/',
          note: 'WSES 2020 穿孔性消化性溃疡急诊诊疗指南官方 PubMed 索引'
        }
      ]
    },
    {
      id: 'evidence',
      title: '2. 医学资料规范和指南情况',
      intro: '本工作台对照国际权威外科、内镜与肿瘤药学规范设计字段结构，明确标注原件与入口状态，所有诊断、手术时机与抗感染/营养过渡决策均归胃肠外科与肿瘤科主诊医生。',
      table: {
        head: ['机构', '文件', '版本 / 年份', '原件状态', '本台的用途'],
        rows: [
          ['WSES', '腹腔感染与胃肠道穿孔全球临床路径指南', '2021', { url: 'https://pubmed.ncbi.nlm.nih.gov/34563232/', kind: 'fulltext', text: 'PubMed 官方入口 ↗' }, '对齐急性期 NPO 禁食减压、感染源控制与术后营养过渡字段'],
          ['FDA', 'AVASTIN (bevacizumab) 官方说明书', '2020', { url: 'https://www.accessdata.fda.gov/drugsatfda_docs/label/2020/125085s337lbl.pdf', kind: 'pdf', text: '官方 PDF 原件 ↗' }, '对齐消化道穿孔永久停药与择期手术 ≥28 天洗脱窗红线'],
          ['ESGE', '恶性结直肠梗阻自膨式金属支架（SEMS）指南', '2020', { url: 'https://pubmed.ncbi.nlm.nih.gov/32259849/', kind: 'fulltext', text: 'PubMed 官方入口 ↗' }, '对齐内镜支架与抗血管生成药物联用穿孔高危风险警示'],
          ['SIS', '复杂腹腔感染抗菌药物与感染源控制修订指南', '2017', { url: 'https://pubmed.ncbi.nlm.nih.gov/28085573/', kind: 'fulltext', text: 'PubMed 官方入口 ↗' }, '对齐广谱抗感染覆盖革兰阴性菌与厌氧菌及疗程评估']
        ]
      },
      sources: [
        {
          org: 'FDA',
          doc: 'AVASTIN (bevacizumab) Prescribing Information — Gastrointestinal Perforations & Surgery',
          version: 'FDA Label 2020',
          original: true,
          kind: 'pdf',
          url: 'https://www.accessdata.fda.gov/drugsatfda_docs/label/2020/125085s337lbl.pdf',
          note: 'FDA 贝伐珠单抗官方说明书（胃肠道穿孔永久停药与 ≥28 天手术洗脱窗）'
        },
        {
          org: 'ESGE',
          doc: 'Self-expandable metal stents for obstructing colonic and extracolonic cancer: ESGE Guideline Update',
          version: 'Endoscopy 2020',
          original: true,
          kind: 'fulltext',
          url: 'https://pubmed.ncbi.nlm.nih.gov/32259849/',
          note: 'ESGE 2020 结直肠支架指南官方 PubMed 索引'
        }
      ]
    },
    {
      id: 'landscape',
      title: '3. 目前治疗全景概要',
      ordering: {
        mode: 'source-order',
        sourceUrl: 'https://pubmed.ncbi.nlm.nih.gov/34563232/',
        rationale: '严格按照 WSES 穿孔与腹腔感染指南临床路径顺序呈现：急诊 NPO 与胃肠减压、广谱静脉抗感染、外科修补/造瘘与感染源控制、以及术后 TPN 向肠内营养（EN）过渡，不作个体排序推荐。'
      },
      intro: '消化道穿孔的临床管理围绕「急诊减压阻断渗漏 → 广谱抗感染 → 外科修补/造瘘 → 营养过渡与造口还纳评估」四条泳道协同推进。',
      points: [
        '泳道 1（NPO + NG 管胃肠减压）：一旦疑似或确诊穿孔，立即绝对禁食禁水（NPO）并留置鼻胃管持续负压减压，减少消化液继续漏入腹腔；待气腹吸收、引流液转清且肠功能恢复后由外科评估拔管。',
        '泳道 2（广谱静脉抗感染）：覆盖腹腔常见革兰阴性杆菌与厌氧菌（如美罗培南、哌拉西林他唑巴坦等），结合术中腹水培养药敏与 PCT/CRP 下降趋势由医生评估降阶梯或停药。',
        '泳道 3（急诊修补或保护性造瘘术）：胃肠外科根据穿孔部位、腹腔污染程度及肿瘤退缩情况行腹腔镜/开腹修补、大网膜覆盖、腹腔冲洗引流或保护性肠造瘘/空肠营养造口；恢复期经水溶性造影确认无渗漏后进入造口还纳 MDT 评估。',
        '泳道 4（TPN 向 EN 营养过渡）：术后早期给予全肠外营养（TPN）维持热量与白蛋白（Alb），肠功能恢复后逐步过渡至短肽/整蛋白型肠内营养（EN）及低渣半流质，促进吻合口与切口愈合。',
        '以上仅为公开指南中的常见临床路径，不代表任何一项适合你；具体外科修补、抗感染与营养过渡方案需要问你的医生。'
      ],
      sources: [
        {
          org: 'WSES',
          doc: 'WSES/GAIS/SIS-E/WSIS/AAST global clinical pathways for patients with intra-abdominal infections',
          version: 'WJES 2021',
          original: true,
          kind: 'fulltext',
          url: 'https://pubmed.ncbi.nlm.nih.gov/34563232/',
          note: 'WSES 2021 腹腔感染与胃肠道穿孔全球临床路径指南'
        },
        {
          org: 'SIS',
          doc: 'The Surgical Infection Society Revised Guidelines on the Management of Intra-Abdominal Infection',
          version: 'Surg Infect 2017',
          original: true,
          kind: 'fulltext',
          url: 'https://pubmed.ncbi.nlm.nih.gov/28085573/',
          note: 'SIS 复杂腹腔感染抗菌药物与感染源控制指南官方 PubMed 索引'
        }
      ]
    },
    {
      id: 'trend',
      title: '4. 发展趋势',
      intro: '肿瘤系统治疗与内镜介入时代正通过多学科（MDT）前置风险规避与加速康复流程，降低消化道穿孔的围手术期并发症。',
      points: [
        '高危人群前置规避：ESGE 指南明确建议结直肠支架置入患者避免联用抗血管生成药物；胃肠淋巴瘤首次强效免疫化疗前加强全层浸润评估与急性腹痛宣教。',
        '多指标动态联动：联合 WBC、ANC、PCT、CRP、血乳酸、Hb、Alb 连续轨迹以及腹痛 NRS、引流液性状/气腹吸收离散节点，辅助 MDT 更精准把握抗感染停药、EN 启动及造口还纳窗口。'
      ],
      sources: [
        {
          org: 'Annals of Oncology',
          doc: 'Bowel perforation in intestinal lymphoma: incidence and clinical features',
          version: 'Ann Oncol 2013',
          original: true,
          kind: 'fulltext',
          url: 'https://pubmed.ncbi.nlm.nih.gov/23704194/',
          note: '胃肠道淋巴瘤化疗相关穿孔临床研究官方 PubMed 索引'
        }
      ]
    }
  ]
}
