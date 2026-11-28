/* 小护胃宝 GiPerfPal · 消化道穿孔（GI Perforation · CX-009）工作台前端核心
 * 严格遵守：
 *  1. 仅使用 style.css / primer.css / page-view.css 已定义类（未定义 CSS 类 <= 2，目标 0）；
 *  2. 3 大随访指标分组 + 3D 翻转卡 + 5 刻度一图秀（padR = 188 >= 168、末端标签完整不截断、顶部 4 泳道错行排布、开关泳道不改 path[d] 坐标、离散指标 chartMode:'dots' 不连折线）；
 *  3. 双红线：疑似穿孔绝对 NPO 禁食禁水/禁灌肠泻药止痛药 + 穿孔后永久停用抗血管生成药/择期手术≥28天洗脱窗；
 *  4. 临床试验走 window.TrialMatch（健康志愿者/预防性疫苗硬排除 pct: 0, tier: '硬性条件不满足'）；私密记录走三出口隔离。
 */
;(function () {
  'use strict'

  var APP_INFO = { version: '__VERSION_DISPLAY__', build: '__BUILD_DATE__' }
  var THEMES = ['healing-paper', 'clinical-sage', 'dawn-clarity', 'night-paper']

  var NAV_ITEMS = [
    { key: 'dashboard', label: '看板', sub: '双红线与状态卡', subs: [{ key: 'overview', label: '全景总览' }, { key: 'alerts', label: '双红线与待问提醒' }] },
    { key: 'metrics', label: '指标', sub: '3大分组与3D翻转卡', subs: [{ key: 'cards', label: '3组指标卡（点击翻转）' }, { key: 'table', label: '全部测量明细' }] },
    { key: 'timeline', label: '一图秀', sub: '感染灌注/营养与离散节点', subs: [{ key: 'chart', label: '多指标一图秀' }, { key: 'discrete', label: '离散节点轨（NRS/引流气腹）' }] },
    { key: 'treatment', label: '发作与治疗', sub: '4条泳道 · 穿孔修补与EN过渡', subs: [{ key: 'regimen_plan', label: '减压/抗感染/修补/EN泳道' }, { key: 'episodes', label: '穿孔发作与洗脱红线' }] },
    { key: 'care', label: '体征与影像', sub: '腹膜刺激征 · 游离气体照录', subs: [{ key: 'signs_verbatim', label: '急性腹痛与板状腹照录' }, { key: 'imaging_verbatim', label: '立位腹平片/CT 气腹照录' }] },
    { key: 'trials', label: '临床试验', sub: '穿孔/腹腔感染/EN与造口粗筛', subs: [{ key: 'match', label: '试验粗筛对照' }, { key: 'saved', label: '已收藏待问' }] },
    { key: 'records', label: '资料与报告', sub: '病历/用药/医院/解析', subs: [{ key: 'docs', label: '报告与原件' }, { key: 'meds', label: '在用与停用药物' }, { key: 'hospitals', label: '就诊医院' }, { key: 'import', label: '本机文本抽取' }] },
    { key: 'visits', label: '外科MDT与私密', sub: '问题清单与私密隔离区', subs: [{ key: 'prep', label: '外科/肿瘤MDT问题清单' }, { key: 'feelings', label: '私密感受（三出口隔离）' }] }
  ]

  var state = {
    profileId: 'gip-a',
    page: 'dashboard',
    sub: {
      dashboard: 'overview',
      metrics: 'cards',
      timeline: 'chart',
      treatment: 'regimen_plan',
      care: 'signs_verbatim',
      trials: 'match',
      records: 'docs',
      visits: 'prep'
    },
    sel: ['LACTATE', 'PCT', 'CRP', 'PAIN_NRS'],
    range: 'all',
    showEpisodes: true,
    pinnedPoint: null,
    flipped: {},
    themeIdx: 0,
    largeFont: false,
    trialPrefs: { type: 'all', region: 'all', phase: 'all', keyword: '' },
    trialRecords: null,
    trialSnapshotTotal: 5,
    lastImportCandidates: []
  }

  function $(sel, root) { return (root || document).querySelector(sel) }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;')
  }

  function data() { return window.DEMO_DATA || { TODAY: '2026-11-28', METRIC_DEFS: [], METRIC_GROUPS: [], TRIAL_STUDIES: [], profiles: [] } }

  function currentProfile() {
    var ps = data().profiles || []
    for (var i = 0; i < ps.length; i++) if (ps[i].id === state.profileId) return ps[i]
    return ps[0] || { id: 'empty', name: '未建档', labs: [], treatments: [], episodes: [] }
  }

  function metricDefs() { return data().METRIC_DEFS || [] }
  function metricGroups() { return data().METRIC_GROUPS || [] }
  function defOf(key) {
    var ds = metricDefs()
    for (var i = 0; i < ds.length; i++) if (ds[i].key === key) return ds[i]
    return null
  }

  function filterPublicRecords(rows) {
    return (Array.isArray(rows) ? rows : []).filter(function (r) { return r && !r.private && !r.is_private })
  }

  function countPrivateRecords(prof) {
    if (!prof) return 0
    var buckets = [prof.feelings, prof.labs, prof.episodes, prof.treatments, prof.visitPrep, prof.reports, prof.docs, prof.meds]
    var n = 0
    for (var i = 0; i < buckets.length; i++) {
      var arr = buckets[i] || []
      for (var j = 0; j < arr.length; j++) if (arr[j] && (arr[j].private || arr[j].is_private)) n++
    }
    return n
  }

  function dayDiff(fromIso, toIso) {
    if (!fromIso || !toIso) return null
    var a = Date.parse(fromIso + 'T00:00:00'), b = Date.parse(toIso + 'T00:00:00')
    if (!isFinite(a) || !isFinite(b)) return null
    return Math.round((b - a) / 86400000)
  }

  function fmtNum(v, dec) {
    if (v == null || !isFinite(Number(v))) return '—'
    var n = Number(v)
    return dec != null ? n.toFixed(dec) : String(n)
  }

  function isDiscrete(def) {
    return Boolean(def && (def.discrete || def.chartMode === 'dots' || def.chartMode === 'discrete_node'))
  }

  function shortTitleOf(def) {
    if (!def) return ''
    return def.shortTitle || def.title
  }

  function rangeCutoff(rangeKey) {
    var today = data().TODAY || '2026-11-28'
    var ms = Date.parse(today + 'T00:00:00')
    if (rangeKey === '3m') return ms - 92 * 86400000
    if (rangeKey === '6m') return ms - 183 * 86400000
    if (rangeKey === '1y') return ms - 366 * 86400000
    return 0
  }

  function labsFor(prof, metricKey, rangeKey) {
    var rows = filterPublicRecords(prof.labs).filter(function (l) { return l.metricKey === metricKey && l.value != null })
    rows.sort(function (a, b) { return String(a.date || '').localeCompare(String(b.date || '')) })
    var cut = rangeKey ? rangeCutoff(rangeKey) : 0
    if (cut > 0) {
      rows = rows.filter(function (l) {
        var ms = Date.parse(String(l.date || '').slice(0, 10) + 'T00:00:00')
        return isFinite(ms) && ms >= cut
      })
    }
    return rows
  }

  function deltaText(rows, def) {
    if (!rows || rows.length < 2) return '仅 1 次记录'
    var last = Number(rows[rows.length - 1].value)
    var prev = Number(rows[rows.length - 2].value)
    var d = last - prev
    if (!isFinite(d)) return '—'
    if (def && def.changeMode === 'pct' && prev !== 0) {
      var pct = (d / Math.abs(prev)) * 100
      return (pct >= 0 ? '较上次 +' : '较上次 ') + pct.toFixed(0) + '%'
    }
    return (d >= 0 ? '较上次 +' : '较上次 ') + d.toFixed(def ? def.decimals : 1) + ' ' + (def ? def.unit : '')
  }

  function statusTag(row, def) {
    if (!row || row.value == null) return '<span class="tag">待记录</span>'
    var v = Number(row.value)
    if (def && def.key === 'LACTATE' && v >= 4.0) return '<span class="tag warn">高危乳酸 ≥4.0</span>'
    if (def && def.key === 'LACTATE' && v > 2.0) return '<span class="tag warn">低灌注提示 &gt;2.0</span>'
    if (def && def.key === 'PAIN_NRS' && v >= 7) return '<span class="tag warn">重度剧痛 ≥7（NPO）</span>'
    if (def && def.key === 'ALB' && v < 30) return '<span class="tag warn">低蛋白 &lt;30</span>'
    if (row.refHigh != null && v > Number(row.refHigh)) return '<span class="tag warn">高于参考</span>'
    if (row.refLow != null && v < Number(row.refLow)) return '<span class="tag warn">低于参考</span>'
    return '<span class="tag ok">参考内</span>'
  }

  function swimColor(kind) {
    var map = {
      npo_ng: '#0284c7',
      abx_broad: '#b45309',
      surgery_repair: '#dc2626',
      nutrition_tpn_en: '#0f766e',
      other: '#475569'
    }
    return map[kind] || '#1f5a7a'
  }

  function courseKindLabel(kind) {
    var map = {
      npo_ng: 'NPO + 胃肠减压',
      abx_broad: '广谱抗感染（G-/厌氧菌）',
      surgery_repair: '急诊修补 / 造瘘与还纳评估',
      nutrition_tpn_en: 'TPN 向 EN 过渡',
      other: '其他支持'
    }
    return map[kind] || kind
  }

  function showToast(msg) {
    var t = $('#toast')
    if (!t) return
    t.textContent = msg
    t.classList.add('show')
    clearTimeout(showToast._timer)
    showToast._timer = setTimeout(function () { t.classList.remove('show') }, 2600)
  }

  function postAgentDraft(prompt) {
    var text = String(prompt || '').trim()
    if (!text) return
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: 'gi-perforation:agent-draft', prompt: text }, window.location.origin)
      }
    } catch {}
    var inp = $('#agent-input'), pane = $('#agent-pane')
    if (inp && pane) {
      pane.classList.remove('collapsed')
      inp.value = inp.value.trim() ? inp.value + '\n\n' + text : text
      inp.focus()
    }
    showToast('已将脱敏客观草稿填入 AI 输入框（只填不自动发送）')
  }

  function buildPublicSummaryDraft(prof) {
    var eps = filterPublicRecords(prof.episodes)
    var ep = eps[0] || {}
    var labs = filterPublicRecords(prof.labs)
    var latestBy = {}
    labs.forEach(function (l) { latestBy[l.metricKey] = l })
    var prep = filterPublicRecords(prof.visitPrep).filter(function (v) { return v.selectedForExport !== false })
    var lines = [
      '【小护胃宝 GiPerfPal 胃肠外科/肿瘤科复诊客观事实整理草稿（仅公开记录，不含私密记录）】',
      '档案：' + prof.name + (prof.ageYears ? '（' + prof.ageYears + '岁）' : '') + ' · ' + (prof.tag || ''),
      '肿瘤与用药背景：' + (prof.primaryTumorText || '未登记'),
      '穿孔发作要素：起病=' + (ep.onsetAt || '—') + '，NPO禁食=' + (ep.npoStartedAt || '—') +
        '，抗血管生成药=' + (ep.antiAngiogenicDrug || '无') +
        (ep.daysSinceLastDose != null ? '（末次距穿孔 ' + ep.daysSinceLastDose + ' 天）' : ''),
      '影像游离气体原文：' + (ep.imagingFreegasVerbatim || '未登记'),
      '最新关键指标：乳酸=' + fmtNum(latestBy.LACTATE && latestBy.LACTATE.value, 1) + ' mmol/L，PCT=' +
        fmtNum(latestBy.PCT && latestBy.PCT.value, 2) + ' ng/mL，CRP=' + fmtNum(latestBy.CRP && latestBy.CRP.value, 1) +
        ' mg/L，Alb=' + fmtNum(latestBy.ALB && latestBy.ALB.value, 1) + ' g/L',
      '待问清单：' + (prep.map(function (v, idx) { return (idx + 1) + '. ' + v.content }).join('；') || '无'),
      '请帮我把上述公开客观事实整理成简洁的外科/肿瘤 MDT 沟通提纲；不要做诊断、手术时机裁定或用药推荐。'
    ]
    return lines.join('\n')
  }

  function metricCardHtml(prof, def) {
    var rows = labsFor(prof, def.key, 'all')
    var last = rows.length ? rows[rows.length - 1] : null
    var flipped = Boolean(state.flipped[def.key])
    var valStr = last ? fmtNum(last.value, def.decimals) : '—'
    var dateStr = last ? last.date : '暂无记录'
    var refStr = last && (last.refLow != null || last.refHigh != null)
      ? ('参考 ' + (last.refLow != null ? last.refLow : '') + '–' + (last.refHigh != null ? last.refHigh : '') + ' ' + def.unit)
      : (def.note || '')

    var spark = ''
    if (rows.length >= 2) {
      var vals = rows.map(function (r) { return Number(r.value) })
      var mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals)
      var span = mx - mn || 1
      if (isDiscrete(def)) {
        var dots = rows.map(function (r, i) {
          var x = 14 + (i / (rows.length - 1)) * 152
          var y = 32 - ((Number(r.value) - mn) / span) * 22
          return '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="3.6" fill="' + esc(def.color) + '"/>'
        }).join('')
        spark = '<svg class="spark" viewBox="0 0 180 40" aria-hidden="true">' + dots + '</svg>'
      } else {
        var pts = rows.map(function (r, i) {
          var x = 8 + (i / (rows.length - 1)) * 164
          var y = 34 - ((Number(r.value) - mn) / span) * 26
          return x.toFixed(1) + ',' + y.toFixed(1)
        }).join(' ')
        spark = '<svg class="spark" viewBox="0 0 180 40" aria-hidden="true"><polyline fill="none" stroke="' + esc(def.color) + '" stroke-width="2.2" points="' + pts + '"/></svg>'
      }
    }

    var recentRows = rows.slice(-4).reverse().map(function (r) {
      return '<li><span>' + esc(r.date) + '</span><b>' + esc(fmtNum(r.value, def.decimals)) + ' ' + esc(def.unit) + '</b></li>'
    }).join('')

    return '<div class="flip-card' + (flipped ? ' flipped' : '') + '" data-flip="' + esc(def.key) + '">' +
      '<div class="flip-inner">' +
        '<div class="flip-face flip-front">' +
          '<div class="fc-head"><span class="fc-title">' + esc(def.title) + '</span>' + statusTag(last, def) + '</div>' +
          '<div class="fc-val"><strong>' + esc(valStr) + '</strong><span>' + esc(def.unit) + '</span></div>' +
          spark +
          '<div class="fc-foot"><span>' + esc(dateStr) + ' · ' + esc(deltaText(rows, def)) + '</span><em>点击翻转明细 ↻</em></div>' +
        '</div>' +
        '<div class="flip-face flip-back">' +
          '<div class="fc-head"><span class="fc-title">' + esc(def.title) + ' · 最近记录</span><em>正面 ↺</em></div>' +
          '<ul class="fc-list">' + (recentRows || '<li class="muted">暂无测量</li>') + '</ul>' +
          '<div class="fc-note">' + esc(refStr) + '</div>' +
        '</div>' +
      '</div>' +
    '</div>'
  }

  function renderDashboard(prof, sub) {
    var eps = filterPublicRecords(prof.episodes)
    var ep = eps[0] || null
    var privCount = countPrivateRecords(prof)
    var anchorDays = dayDiff(prof.anchorDate, data().TODAY || '2026-11-28')
    var antiAngioBadge = ep && ep.antiAngiogenicDrug
      ? '<span class="tag warn">' + esc(ep.antiAngiogenicDrug) + ' · 穿孔后永久停用</span>'
      : '<span class="tag ok">既往穿孔史 · 严禁联用抗血管生成药</span>'

    if (sub === 'alerts') {
      var prep = filterPublicRecords(prof.visitPrep)
      return '<section class="card">' +
        '<div class="card-head"><div><h2>消化道穿孔双安全红线与外科/MDT 待问提醒</h2><p>红线 1：NPO 绝对禁食禁水/禁灌肠泻药止痛药 · 红线 2：穿孔后永久停用抗血管生成药 &amp; 择期手术 ≥28 天洗脱窗</p></div>' +
        '<button type="button" class="btn-primary" data-action="send-ai-summary">送到 AI 整理</button></div>' +
        '<div class="redline-banner">' +
          '<div><strong>红线 1 · 疑似穿孔绝对禁食禁水（NPO）与严禁掩盖体征</strong><p>突发刀割样剧痛、板状腹或影像学提示游离气体时，立即绝对禁食禁水、严禁自行灌肠/服泻药或自服强效止痛药，立即急诊外科留置鼻胃管胃肠减压（NG tube）。</p></div>' +
          '<div><strong>红线 2 · 永久停用抗血管生成药与择期手术 ≥28 天洗脱窗</strong><p>一旦发生贝伐珠单抗/雷莫西尤单抗/阿帕替尼/仑伐替尼相关穿孔，必须永久停用且严禁重启；无穿孔史拟行择期腹部手术或造口还纳术前须严守 ≥28 天洗脱窗。</p></div>' +
        '</div>' +
        '<ul class="list">' + (prep.map(function (v) {
          return '<li><div><span class="tag">' + esc(v.sourceRef || v.kind) + '</span> <strong>' + esc(v.content) + '</strong></div><small>' + esc(v.addedOn || '') + '</small></li>'
        }).join('') || '<li class="muted">暂无待问条目</li>') + '</ul>' +
      '</section>'
    }

    var dashKeys = (prof.dashKeys && prof.dashKeys.length) ? prof.dashKeys : ['LACTATE', 'PCT', 'CRP', 'ALB']
    var quickCards = dashKeys.map(function (k) {
      var d = defOf(k)
      return d ? metricCardHtml(prof, d) : ''
    }).join('')

    return '<section class="hero-card">' +
      '<div class="hero-main">' +
        '<div class="hero-badges"><span class="tag ok">' + esc(prof.tag || '消化道穿孔随访') + '</span>' + antiAngioBadge +
        (anchorDays != null ? '<span class="tag">距锚点第 ' + anchorDays + ' 天</span>' : '') +
        '<span class="tag">私密隔离 ' + privCount + ' 条</span></div>' +
        '<h2>' + esc(prof.name) + (prof.ageYears ? ' · ' + prof.ageYears + '岁' : '') + '</h2>' +
        '<p class="hero-headline">' + esc(prof.headline || '本机消化道穿孔随访档案') + '</p>' +
        '<p class="hero-sub"><b>肿瘤与用药背景：</b>' + esc(prof.primaryTumorText || '未登记') + '</p>' +
        (prof.actionPlan ? '<div class="verbatim-box"><strong>医生行动计划【原话照录】：</strong>' + esc(prof.actionPlan) + '</div>' : '') +
      '</div>' +
      '<div class="hero-actions">' +
        '<button type="button" class="btn-primary" data-action="add-lab">＋ 记录化验/体征</button>' +
        '<button type="button" class="btn-ghost" data-action="send-ai-summary">送到 AI 整理</button>' +
        '<button type="button" class="btn-ghost" data-primer-open data-primer-entry="hero">? 疾病概要</button>' +
      '</div>' +
    '</section>' +
    '<section class="card">' +
      '<div class="card-head"><div><h2>关键感染、灌注与营养储备指标卡（点击翻转看最近 4 次）</h2><p>所有数值按原报告单位展示，仅作事实追踪，不替代外科/肿瘤科医生判断</p></div>' +
      '<button type="button" class="btn-mini" data-action="go-page" data-to="metrics">查看全部 9 项指标 →</button></div>' +
      '<div class="flip-grid">' + quickCards + '</div>' +
    '</section>' +
    '<section class="card">' +
      '<div class="card-head"><div><h2>消化道穿孔安全双红线核对</h2><p>急性期禁食减压与抗血管生成药物洗脱/永久停药防线</p></div></div>' +
      '<div class="redline-banner">' +
        '<div><strong>① NPO 绝对禁食禁水 + 胃肠减压</strong><p>' + esc((ep && ep.npoRedlineNote) || '疑似穿孔立即禁食禁水、禁灌肠泻药止痛药，急诊留置鼻胃管减压。') + '</p></div>' +
        '<div><strong>② 抗血管生成永久停用 / ≥28 天洗脱窗</strong><p>' + esc((ep && ep.washoutRedlineNote) || '穿孔后永久停用抗血管生成药；择期手术须满足 ≥28 天洗脱窗。') + '</p></div>' +
      '</div>' +
    '</section>'
  }

  function renderMetrics(prof, sub) {
    var defs = metricDefs()
    if (sub === 'table') {
      var rows = filterPublicRecords(prof.labs).slice().sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')) })
      return '<section class="card">' +
        '<div class="card-head"><div><h2>全部公开化验、体征与离散节点明细（共 ' + rows.length + ' 条）</h2><p>私密标记记录已隔离，不在此表汇总导出</p></div>' +
        '<button type="button" class="btn-primary" data-action="add-lab">＋ 新增记录</button></div>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>日期</th><th>指标</th><th>阶段</th><th>数值 / 说明</th><th>参考区间</th><th>方法 / 机构</th></tr></thead><tbody>' +
        (rows.map(function (r) {
          var d = defOf(r.metricKey)
          var ref = (r.refLow != null || r.refHigh != null) ? ((r.refLow != null ? r.refLow : '') + '–' + (r.refHigh != null ? r.refHigh : '')) : '—'
          var valDisp = fmtNum(r.value, d ? d.decimals : 1) + ' ' + (r.unit || (d ? d.unit : '')) + (r.valueText ? '（' + r.valueText + '）' : '')
          return '<tr><td>' + esc(r.date || '—') + '</td><td><b>' + esc(d ? d.title : r.metricKey) + '</b></td><td>' + esc(r.carePhase || '—') + '</td><td>' + esc(valDisp) + '</td><td>' + esc(ref) + '</td><td>' + esc((r.method || '') + (r.org ? ' · ' + r.org : '')) + '</td></tr>'
        }).join('') || '<tr><td colspan="6" class="muted">暂无测量记录</td></tr>') +
        '</tbody></table></div>' +
      '</section>'
    }

    var groups = metricGroups()
    return groups.map(function (g) {
      var gDefs = defs.filter(function (d) { return d.category === g.key })
      return '<section class="card">' +
        '<div class="card-head"><div><h2>' + esc(g.title) + '</h2><p>点击任意指标卡可 3D 翻转查看最近测量明细与参考说明</p></div>' +
        '<button type="button" class="btn-mini" data-action="add-lab">＋ 补录指标</button></div>' +
        '<div class="flip-grid">' + gDefs.map(function (d) { return metricCardHtml(prof, d) }).join('') + '</div>' +
      '</section>'
    }).join('')
  }

  function renderTimeline(prof, sub) {
    var defs = metricDefs()
    if (sub === 'discrete') {
      var discDefs = defs.filter(isDiscrete)
      return '<section class="card">' +
        '<div class="card-head"><div><h2>离散临床节点轨（腹痛 NRS 评分 / 引流液性状与气腹吸收）</h2><p>严格以离散散点（chartMode: dots）记录每次评估节点，不连折线</p></div>' +
        '<button type="button" class="btn-primary" data-action="add-lab">＋ 记录离散节点</button></div>' +
        '<div class="flip-grid">' + discDefs.map(function (d) { return metricCardHtml(prof, d) }).join('') + '</div>' +
      '</section>'
    }

    var pickedDefs = state.sel.map(defOf).filter(Boolean)
    if (!pickedDefs.length) pickedDefs = defs.slice(0, 3)

    var seriesMap = {}
    var allDates = []
    pickedDefs.forEach(function (d) {
      var rows = labsFor(prof, d.key, state.range)
      seriesMap[d.key] = rows
      rows.forEach(function (r) { if (r.date) allDates.push(String(r.date).slice(0, 10)) })
    })
    ;(prof.treatments || []).forEach(function (t) {
      if (t.startDate) allDates.push(String(t.startDate).slice(0, 10))
      if (t.endDate) allDates.push(String(t.endDate).slice(0, 10))
    })
    allDates.sort()
    var minMs = allDates.length ? Date.parse(allDates[0] + 'T00:00:00') : Date.parse('2026-11-01T00:00:00')
    var maxMs = allDates.length ? Date.parse(allDates[allDates.length - 1] + 'T00:00:00') : Date.parse('2026-11-28T00:00:00')
    if (maxMs <= minMs) maxMs = minMs + 86400000 * 3

    var W = 900, H = 396
    var padL = 46, padR = 188, padT = 96, padB = 34
    var plotW = W - padL - padR
    var plotH = H - padT - padB

    function xFor(iso) {
      var ms = Date.parse(String(iso || '').slice(0, 10) + 'T00:00:00')
      if (!isFinite(ms)) return padL
      return padL + ((ms - minMs) / (maxMs - minMs)) * plotW
    }

    /* 顶部 4 条治疗泳道错行排布（在 padT 上方独立区域绘制，开关泳道绝不改曲线坐标） */
    var swimHtml = ''
    if (state.showEpisodes && (prof.treatments || []).length) {
      var trs = prof.treatments || []
      swimHtml = '<g data-swimlanes="true">' + trs.map(function (t, i) {
        var rowIdx = i % 4
        var y = 8 + rowIdx * 20
        var x1 = xFor(t.startDate)
        var x2 = t.endDate ? xFor(t.endDate) : (padL + plotW)
        var w = Math.max(22, x2 - x1)
        var col = swimColor(t.courseKind)
        return '<rect x="' + x1.toFixed(1) + '" y="' + y + '" width="' + w.toFixed(1) + '" height="16" rx="4" fill="' + col + '" opacity="0.20" stroke="' + col + '" stroke-width="1"/>' +
          '<text x="' + (x1 + 5).toFixed(1) + '" y="' + (y + 11.5) + '" font-size="10.5" fill="#162433">' + esc(t.title) + '</text>'
      }).join('') + '</g>'
    }

    var gridHtml = [0, 0.25, 0.5, 0.75, 1].map(function (frac) {
      var y = padT + plotH - frac * plotH
      return '<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + y.toFixed(1) + '" stroke="#cfe0ee" stroke-dasharray="2,3"/>'
    }).join('')

    var axisHtml = [0, 0.25, 0.5, 0.75, 1].map(function (frac) {
      var ms = minMs + frac * (maxMs - minMs)
      var d = new Date(ms).toISOString().slice(5, 10)
      var x = padL + frac * plotW
      return '<line x1="' + x.toFixed(1) + '" y1="' + (padT + plotH) + '" x2="' + x.toFixed(1) + '" y2="' + (padT + plotH + 5) + '" stroke="#94aec4"/>' +
        '<text x="' + x.toFixed(1) + '" y="' + (H - 10) + '" text-anchor="middle" font-size="11" fill="#50677d">' + d + '</text>'
    }).join('') + '<line x1="' + padL + '" y1="' + (padT + plotH) + '" x2="' + (W - padR) + '" y2="' + (padT + plotH) + '" stroke="#94aec4"/>'

    var endLabels = []
    var curvesBody = pickedDefs.map(function (def) {
      var rows = seriesMap[def.key] || []
      if (!rows.length) return ''
      var allRows = labsFor(prof, def.key, 'all')
      var allVals = allRows.map(function (r) { return Number(r.value) })
      var mn = Math.min.apply(null, allVals), mx = Math.max.apply(null, allVals)
      var span = mx - mn || 1

      var pts = rows.map(function (r) {
        var x = xFor(r.date)
        var y = padT + plotH - ((Number(r.value) - mn) / span) * (plotH - 12) - 6
        return { x: x, y: y, r: r }
      })

      var pathEl = ''
      if (!isDiscrete(def) && pts.length >= 2) {
        var dStr = pts.map(function (pt, idx) { return (idx === 0 ? 'M' : 'L') + pt.x.toFixed(1) + ' ' + pt.y.toFixed(1) }).join(' ')
        pathEl = '<path d="' + dStr + '" fill="none" stroke="' + esc(def.color) + '" stroke-width="2.4" stroke-linecap="round"/>'
      }

      var dotsEl = pts.map(function (pt, idx) {
        return '<circle cx="' + pt.x.toFixed(1) + '" cy="' + pt.y.toFixed(1) + '" r="' + (isDiscrete(def) ? '5' : '4') + '" fill="' + esc(def.color) + '" stroke="#fff" stroke-width="1.5" style="cursor:pointer" data-pin-metric="' + esc(def.key) + '" data-pin-idx="' + idx + '"/>'
      }).join('')

      var lastPt = pts[pts.length - 1]
      endLabels.push({
        key: def.key,
        color: def.color,
        x: W - padR + 10,
        y: lastPt.y,
        text: shortTitleOf(def) + ' ' + fmtNum(lastPt.r.value, def.decimals) + (def.unit ? ' ' + def.unit : '')
      })

      return '<g data-series="' + esc(def.key) + '">' + pathEl + dotsEl + '</g>'
    }).join('')

    endLabels.sort(function (a, b) { return a.y - b.y })
    for (var li = 1; li < endLabels.length; li++) {
      if (endLabels[li].y - endLabels[li - 1].y < 18) endLabels[li].y = endLabels[li - 1].y + 18
    }
    var maxLabelY = padT + plotH - 4
    if (endLabels.length && endLabels[endLabels.length - 1].y > maxLabelY) {
      endLabels[endLabels.length - 1].y = maxLabelY
      for (var lj = endLabels.length - 2; lj >= 0; lj--) {
        if (endLabels[lj + 1].y - endLabels[lj].y < 18) endLabels[lj].y = endLabels[lj + 1].y - 18
      }
    }
    var endLabelsHtml = endLabels.map(function (lb) {
      var clampedY = Math.min(maxLabelY, Math.max(padT + 10, lb.y))
      return '<text x="' + lb.x + '" y="' + clampedY.toFixed(1) + '" font-size="11.5" font-weight="600" fill="' + esc(lb.color) + '">' + esc(lb.text) + '</text>'
    }).join('')

    var legendHtml = '<div class="chart-legend">' + pickedDefs.map(function (d) {
      var rs = seriesMap[d.key] || []
      var last = rs.length ? rs[rs.length - 1] : null
      if (!last) return '<span><i style="background:' + esc(d.color) + '"></i><b>' + esc(shortTitleOf(d)) + '</b><em>暂无</em></span>'
      var allRs = labsFor(prof, d.key, 'all')
      var vals = allRs.map(function (r) { return Number(r.value) })
      var lo = fmtNum(Math.min.apply(null, vals), d.decimals), hi = fmtNum(Math.max.apply(null, vals), d.decimals)
      return '<span><i style="background:' + esc(d.color) + '"></i><b>' + esc(shortTitleOf(d)) + ' ' + esc(fmtNum(last.value, d.decimals)) + ' ' + esc(d.unit) + '</b><em>全期 ' + esc(lo) + '–' + esc(hi) + '（' + rs.length + '点' + (isDiscrete(d) ? ' · 离散散点' : '') + '）</em></span>'
    }).join('') + '</div>'

    var swimLegendHtml = (state.showEpisodes && (prof.treatments || []).length)
      ? '<div class="swim-legend">' + (prof.treatments || []).map(function (t) {
          return '<span><i style="background:' + swimColor(t.courseKind) + '"></i>' + esc(t.title) + '（' + esc(t.startDate || '') + (t.endDate ? ' 至 ' + esc(t.endDate) : ' 至今') + '）</span>'
        }).join('') + '</div>' : ''

    var checks = defs.map(function (d) {
      var checked = state.sel.indexOf(d.key) >= 0
      return '<label class="chk-pill' + (checked ? ' on' : '') + '">' +
        '<input type="checkbox" data-pick-metric="' + esc(d.key) + '"' + (checked ? ' checked' : '') + '>' +
        '<span class="dot" style="background:' + esc(d.color) + '"></span>' +
        '<span>' + esc(shortTitleOf(d)) + (isDiscrete(d) ? '（离散）' : '') + '</span>' +
      '</label>'
    }).join('')

    var pinBox = state.pinnedPoint
      ? '<div class="pin-box"><strong>已固定点位：' + esc(state.pinnedPoint.title) + '</strong> · ' + esc(state.pinnedPoint.date) + ' · <b>' + esc(state.pinnedPoint.value) + ' ' + esc(state.pinnedPoint.unit) + '</b>' + (state.pinnedPoint.valueText ? '（' + esc(state.pinnedPoint.valueText) + '）' : '') + ' · ' + esc(state.pinnedPoint.org || '外科/患者') + '<button type="button" class="btn-mini" data-action="go-page" data-to="records">查看原件</button></div>'
      : ''

    return '<section class="card">' +
      '<div class="card-head"><div><h2>消化道穿孔多指标病情一图秀</h2><p>5 刻度时间轴 + 顶部 4 泳道错行排布（开关泳道不改曲线坐标）；腹痛 NRS 与引流/气腹节点以离散散点（dots）渲染不连折线</p></div>' +
      '<div class="toolbar">' +
        '<select id="chart-range" aria-label="时间窗">' +
          '<option value="all"' + (state.range === 'all' ? ' selected' : '') + '>全部时间</option>' +
          '<option value="1y"' + (state.range === '1y' ? ' selected' : '') + '>近 1 年</option>' +
          '<option value="6m"' + (state.range === '6m' ? ' selected' : '') + '>近 6 个月</option>' +
          '<option value="3m"' + (state.range === '3m' ? ' selected' : '') + '>近 3 个月</option>' +
        '</select>' +
        '<label class="chk-pill' + (state.showEpisodes ? ' on' : '') + '"><input type="checkbox" id="toggle-episodes"' + (state.showEpisodes ? ' checked' : '') + '><span>显示治疗泳道</span></label>' +
      '</div></div>' +
      '<div class="metric-picker">' + checks + '</div>' +
      legendHtml +
      '<div class="chart-wrap"><svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="消化道穿孔多指标一图秀">' +
        swimHtml + gridHtml + curvesBody + endLabelsHtml + axisHtml +
      '</svg></div>' +
      '<p class="chart-note">↑ 连续曲线按该指标全期范围独立归一化（0–100%），右侧末端标签完整展示且防重叠排布（padR=' + padR + '）；离散节点仅绘制圆点</p>' +
      pinBox +
      swimLegendHtml +
    '</section>'
  }

  function renderTreatment(prof, sub) {
    if (sub === 'episodes') {
      var eps = filterPublicRecords(prof.episodes)
      return '<section class="card">' +
        '<div class="card-head"><div><h2>穿孔发作时间轴、NPO 减压与抗血管生成洗脱红线</h2><p>结构化记录突发剧痛起病、NPO/NG 管时间、抗血管生成末次给药天数与双安全红线，不作临床裁定</p></div>' +
        '<button type="button" class="btn-primary" data-action="add-episode">＋ 记录新穿孔/评估事件</button></div>' +
        '<ul class="list">' + (eps.map(function (ep) {
          var drugTag = ep.antiAngiogenicDrug
            ? '<span class="tag warn">' + esc(ep.antiAngiogenicDrug) + (ep.daysSinceLastDose != null ? ' · 末次 ' + ep.daysSinceLastDose + ' 天' : '') + ' · 永久停用</span>'
            : '<span class="tag ok">无近期抗血管生成用药</span>'
          return '<li><div><strong>' + esc(ep.episodeDate) + ' · 起病 ' + esc(ep.onsetAt || '—') + '</strong> ' + drugTag +
            '<p class="item-body">NPO 启动：' + esc(ep.npoStartedAt || '—') + ' · NG 管减压：' + esc(ep.ngTubePlacedAt || '—') + ' · 外科会诊/手术：' + esc(ep.surgicalConsultAt || '—') + '</p>' +
            '<small>红线1：' + esc(ep.npoRedlineNote || '—') + ' ｜ 红线2：' + esc(ep.washoutRedlineNote || '—') + (ep.org ? ' · ' + ep.org : '') + '</small></div></li>'
        }).join('') || '<li class="muted">暂无穿孔发作记录</li>') + '</ul>' +
      '</section>'
    }

    var trs = prof.treatments || []
    return '<section class="card">' +
      '<div class="card-head"><div><h2>4 条治疗泳道历程（同步展示于一图秀顶部）</h2><p>覆盖 NPO+NG 管胃肠减压、广谱抗感染（G-/厌氧菌）、急诊修补/造瘘术及 TPN 向 EN 营养过渡</p></div>' +
      '<button type="button" class="btn-primary" data-action="add-treatment">＋ 记录新治疗事件</button></div>' +
      '<ul class="list">' + (trs.map(function (t) {
        return '<li><div><strong><span class="dot" style="background:' + swimColor(t.courseKind) + ';display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px;"></span>' + esc(t.title) + '</strong> <span class="tag">' + esc(t.statusText || '记录中') + '</span>' +
          '<p class="item-body">' + esc(t.regimenText || '') + '</p>' +
          '<small>' + esc(t.startDate || '') + (t.endDate ? ' 至 ' + esc(t.endDate) : ' 至今') + ' · ' + esc(courseKindLabel(t.courseKind)) + (t.safetyNote ? ' · ' + esc(t.safetyNote) : '') + (t.org ? ' · ' + t.org : '') + '</small></div></li>'
      }).join('') || '<li class="muted">暂无治疗记录</li>') + '</ul>' +
      '<div class="card-foot-actions"><button type="button" class="btn-primary" data-action="add-treatment">＋ 记录新治疗事件</button></div>' +
    '</section>'
  }

  function renderCare(prof, sub) {
    var eps = filterPublicRecords(prof.episodes)
    if (sub === 'imaging_verbatim') {
      return '<section class="card">' +
        '<div class="card-head"><div><h2>立位腹平片 / 腹部 CT 游离气体原话照录</h2><p>仅原文摘录放射科关于膈下游离气体、肠壁外游离气体与水溶性造影结果，绝不自动生成诊断结论</p></div></div>' +
        '<ul class="list">' + (eps.map(function (ep) {
          return '<li><div><strong>' + esc(ep.episodeDate) + ' · ' + esc(ep.org || '急诊/影像科') + '</strong>' +
            '<p class="item-body">' + esc(ep.imagingFreegasVerbatim || '未登记影像游离气体原话') + '</p>' +
            '<small>' + esc(ep.note || '') + '</small></div></li>'
        }).join('') || '<li class="muted">暂无影像照录</li>') + '</ul>' +
      '</section>'
    }

    return '<section class="card">' +
      '<div class="card-head"><div><h2>急性腹痛与腹膜刺激征（板状腹）客观要素照录</h2><p>仅完整保存起病时间、疼痛性质原话与医生查体记录之板状腹/压痛反跳痛原文，不指导自行按压腹部自测</p></div></div>' +
      '<ul class="list">' + (eps.map(function (ep) {
        return '<li><div><strong>' + esc(ep.episodeDate) + ' · 背景：' + esc(prof.primaryTumorText || '—') + '</strong>' +
          '<p class="item-body"><b>腹痛性质原话：</b>' + esc(ep.painNatureVerbatim || '待补充') + '</p>' +
          '<p class="item-body"><b>查体腹膜刺激征原话：</b>' + esc(ep.peritonealSignsVerbatim || '待补充') + '</p>' +
          '<small>' + esc(ep.org || '') + '</small></div></li>'
      }).join('') || '<li class="muted">暂无客观体征记录</li>') + '</ul>' +
    '</section>'
  }

  function renderTrials(prof, sub) {
    if (sub === 'saved') {
      var saved = prof.savedTrials || []
      return '<section class="card">' +
        '<div class="card-head"><div><h2>已收藏待问临床试验（' + saved.length + ' 项）</h2><p>登记状态一律未核实，仅供复诊与胃肠外科/肿瘤科医生讨论</p></div></div>' +
        '<ul class="list">' + (saved.map(function (s) {
          return '<li><div><strong>' + esc(s.nctId) + '</strong> <span class="tag ok">' + esc(s.tierLabel) + '</span><small>' + esc(s.statusNote || '登记状态，未核实') + ' · 命中 ' + esc(s.matchedCount) + '/' + esc(s.checkedCount) + '（待确认 ' + esc(s.unknownCount) + '）</small></div></li>'
        }).join('') || '<li class="muted">暂无已收藏试验</li>') + '</ul>' +
      '</section>'
    }

    var TM = window.TrialMatch
    var records = state.trialRecords || data().TRIAL_STUDIES || []
    var kw = (state.trialPrefs.keyword || '').trim().toLowerCase()
    var filtered = records.filter(function (r) {
      if (!kw) return true
      return JSON.stringify(r).toLowerCase().indexOf(kw) >= 0
    })

    var prefsWithHistory = Object.assign({}, state.trialPrefs, {
      hasPerforationHistory: (prof.episodes || []).length > 0
    })

    var cardsHtml = filtered.map(function (r) {
      var sc = TM ? TM.matchTrial(r, prefsWithHistory) : { pct: null, tier: '需补充信息', evidence: [], matchedCount: 0, checkedCount: 0, honestyNote: '' }
      var scoreText = sc.pct == null ? '待补' : (sc.pct + '%')
      var tierCls = sc.pct >= 75 ? 'ok' : (sc.pct === 0 ? 'warn' : '')
      var evHtml = (sc.evidence || []).map(function (it) {
        return '<li><b>' + esc(it.state) + '</b> <span>' + esc(it.label) + '</span><small>' + esc(it.got) + '</small></li>'
      }).join('')
      return '<div class="trial-card">' +
        '<div class="tc-main">' +
          '<div class="tc-head"><h3>' + esc(r.title || r.fullTitle) + '</h3><span class="tag">' + esc(r.nctId) + '</span>' + (r.hasChinaSite ? '<span class="tag ok">含中国/港澳台中心</span>' : '') + '</div>' +
          '<p class="tc-meta">' + esc(r.phase || '未注明分期') + ' · ' + esc(r.rawStudyType || '') + ' · 登记状态未核实（快照 ' + esc(r.snapshotDate || '2026-11-28') + '）</p>' +
          '<p class="tc-sub">适应症：' + esc((r.conditions || []).join(' / ') || '—') + '</p>' +
          '<ul class="tc-ev">' + evHtml + '</ul>' +
          '<div class="tc-foot"><span>' + esc(sc.honestyNote) + '</span><a class="btn-mini" href="' + esc(r.url || '#') + '" target="_blank" rel="noopener noreferrer">官方登记页 ↗</a></div>' +
        '</div>' +
        '<div class="tc-score ' + tierCls + '"><small>登记字段符合度</small><strong>' + esc(scoreText) + '</strong><span>' + esc(sc.tier) + '</span><em>' + esc(sc.matchedCount) + ' / ' + esc(sc.checkedCount) + ' 项对得上</em></div>' +
      '</div>'
    }).join('')

    return '<section class="card">' +
      '<div class="card-head"><div><h2>消化道穿孔与围手术营养临床试验粗筛对照（快照共 ' + (state.trialSnapshotTotal || records.length) + ' 项）</h2><p>仅对照客观快照字段；健康志愿者/预防性疫苗试验一律硬排除（pct: 0, 硬性条件不满足）；含抗血管生成干预会显式提示既往穿孔排除风险</p></div></div>' +
      '<div class="toolbar wrap">' +
        '<select id="trial-type" aria-label="研究类型">' +
          '<option value="all"' + (state.trialPrefs.type === 'all' ? ' selected' : '') + '>全部类型</option>' +
          '<option value="interventional"' + (state.trialPrefs.type === 'interventional' ? ' selected' : '') + '>干预性研究</option>' +
          '<option value="observational"' + (state.trialPrefs.type === 'observational' ? ' selected' : '') + '>观察性研究</option>' +
        '</select>' +
        '<select id="trial-region" aria-label="地区偏好">' +
          '<option value="all"' + (state.trialPrefs.region === 'all' ? ' selected' : '') + '>全部地区</option>' +
          '<option value="china"' + (state.trialPrefs.region === 'china' ? ' selected' : '') + '>优先中国/港澳台中心</option>' +
        '</select>' +
        '<select id="trial-phase" aria-label="临床阶段">' +
          '<option value="all"' + (state.trialPrefs.phase === 'all' ? ' selected' : '') + '>全部阶段</option>' +
          '<option value="acute_repair"' + (state.trialPrefs.phase === 'acute_repair' ? ' selected' : '') + '>急性修补与腹腔抗感染</option>' +
          '<option value="nutrition_stoma"' + (state.trialPrefs.phase === 'nutrition_stoma' ? ' selected' : '') + '>肠内营养过渡与造口还纳</option>' +
        '</select>' +
        '<input type="search" id="trial-kw" placeholder="筛选词（如 perforation / enteral / stoma）" value="' + esc(state.trialPrefs.keyword) + '">' +
      '</div>' +
      '<div class="trial-list">' + (cardsHtml || '<p class="muted">未检索到匹配快照，或正在从本机快照加载…</p>') + '</div>' +
    '</section>'
  }

  function renderRecords(prof, sub) {
    if (sub === 'meds') {
      var meds = filterPublicRecords(prof.meds)
      return '<section class="card">' +
        '<div class="card-head"><div><h2>在用与永久停用药物（原医嘱照录）</h2><p>包含抗感染、抑酸、肠内营养粉剂及穿孔后永久停用之抗血管生成药标记</p></div>' +
        '<button type="button" class="btn-primary" data-action="add-med">＋ 记录用药</button></div>' +
        '<ul class="list">' + (meds.map(function (m) {
          return '<li><div><strong>' + esc(m.name) + '</strong><p class="item-body">' + esc(m.schedule || '') + '</p><small>起始 ' + esc(m.since || '—') + (m.note ? ' · ' + esc(m.note) : '') + '</small></div></li>'
        }).join('') || '<li class="muted">暂无用药记录</li>') + '</ul>' +
      '</section>'
    }

    if (sub === 'hospitals') {
      var hosps = prof.hospitals || []
      return '<section class="card">' +
        '<div class="card-head"><div><h2>就诊医院与胃肠外科/肿瘤科</h2><p>用于急诊或 MDT 转诊时快速核对联系人</p></div>' +
        '<button type="button" class="btn-primary" data-action="add-hospital">＋ 登记医院</button></div>' +
        '<ul class="list">' + (hosps.map(function (h) {
          return '<li><div><strong>' + esc(h.name) + '</strong><p class="item-body">' + esc(h.dept || '—') + '</p><small>' + esc(h.contact || '') + '</small></div></li>'
        }).join('') || '<li class="muted">暂无医院记录</li>') + '</ul>' +
      '</section>'
    }

    if (sub === 'import') {
      var candHtml = (state.lastImportCandidates || []).map(function (c) {
        return '<li><div><strong>' + esc(c.sourceText || c.metricCode) + '</strong><small>日期：' + esc(c.occurredAt || '未识别') + ' · 通道：' + esc(c.channel || 'local') + '</small></div>' +
          '<button type="button" class="btn-mini" data-action="verify-candidate" data-cid="' + esc(c.candidateId) + '">核对入库</button></li>'
      }).join('')
      return '<section class="card">' +
        '<div class="card-head"><div><h2>本机检验单文本抽取（MinerU 候选队列）</h2><p>支持粘贴 WBC、ANC、PCT、CRP、血乳酸、Hb、白蛋白等文本，抽取后进入待核对队列（in_use=0），人工确认后再入库</p></div></div>' +
        '<textarea id="local-extract-text" rows="5" placeholder="示例：\n2026-11-28\n白细胞计数: 8.2 ×10⁹/L\nPCT: 0.38 ng/mL\nCRP: 28.0 mg/L\n血乳酸: 1.1 mmol/L\n白蛋白: 33.4 g/L"></textarea>' +
        '<div class="toolbar"><button type="button" class="btn-primary" data-action="run-local-extract">执行本机抽取</button></div>' +
        '<ul class="list">' + (candHtml || '<li class="muted">尚未产生待核对候选</li>') + '</ul>' +
      '</section>'
    }

    var reports = filterPublicRecords(prof.reports)
    var docs = filterPublicRecords(prof.docs)
    return '<section class="card">' +
      '<div class="card-head"><div><h2>影像、造影与检验原件档案登记</h2><p>原始文件与核对事实分表存放，避免信息混淆</p></div>' +
      '<button type="button" class="btn-primary" data-action="add-doc">＋ 登记原件</button></div>' +
      '<ul class="list">' + (reports.map(function (r) {
        return '<li><div><strong>' + esc(r.title) + '</strong> <span class="tag">' + esc(r.sourceState || '原件已登记') + '</span><p class="item-body">' + esc(r.keyFinding || '') + '</p><small>' + esc(r.reportedOn || '') + ' · ' + esc(r.kind || '') + '</small></div></li>'
      }).join('') || '') +
      (docs.map(function (d) {
        return '<li><div><strong>' + esc(d.name) + '</strong> <span class="tag ok">' + esc(d.state || '已登记') + '</span><small>' + esc(d.docDate || '') + ' · ' + esc(d.docType || '') + '</small></div></li>'
      }).join('') || '') + '</ul>' +
    '</section>'
  }

  function renderVisits(prof, sub) {
    if (sub === 'feelings') {
      var feels = prof.feelings || []
      return '<section class="card">' +
        '<div class="card-head"><div><h2>私密感受记录（三出口严格隔离）</h2><p>默认 is_private=1：绝不进入看板公开摘要、外科 MDT 复诊导出与 AI 对话上下文</p></div>' +
        '<button type="button" class="btn-primary" data-action="add-feeling">＋ 记一条私密感受</button></div>' +
        '<ul class="list">' + (feels.map(function (f) {
          return '<li><div><strong>' + esc(f.topic || '私密自述') + '</strong> <span class="tag warn">私密隔离</span><p class="item-body">' + esc(f.body) + '</p><small>' + esc(f.notedOn || '') + ' · ' + esc(f.author || '患者') + '</small></div></li>'
        }).join('') || '<li class="muted">暂无私密感受记录</li>') + '</ul>' +
      '</section>'
    }

    var prep = filterPublicRecords(prof.visitPrep)
    return '<section class="card">' +
      '<div class="card-head"><div><h2>胃肠外科 / 肿瘤科 MDT 问题清单（可一键送到 AI 整理）</h2><p>仅包含公开记录与勾选导出条目，绝不含私密感受</p></div>' +
      '<div class="toolbar"><button type="button" class="btn-ghost" data-action="send-ai-summary">送到 AI 整理</button><button type="button" class="btn-primary" data-action="add-visit-prep">＋ 新增待问问题</button></div></div>' +
      '<ul class="list">' + (prep.map(function (v) {
        return '<li><div><span class="tag">' + esc(v.sourceRef || v.kind) + '</span> <strong>' + esc(v.content) + '</strong><small>' + esc(v.addedOn || '') + '</small></div></li>'
      }).join('') || '<li class="muted">暂无待问问题</li>') + '</ul>' +
    '</section>'
  }

  function openFormDialog(title, fieldsHtml, onSubmit) {
    var dlg = $('#dialog'), body = $('#dialog-body'), titleEl = $('#dialog-title'), form = $('#dialog-form')
    if (!dlg || !body || !titleEl || !form) return
    titleEl.textContent = title
    body.innerHTML = fieldsHtml
    form.onsubmit = function (ev) {
      ev.preventDefault()
      onSubmit(new FormData(form))
      dlg.close()
    }
    dlg.showModal()
  }

  function apiPost(path, payload) {
    var base = window.GIP_API_BASE || ''
    return fetch(base + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (r) { return r.json() })
  }

  function refreshFromServer(fallbackFn) {
    if (!window.GIP_LIVE_API) { fallbackFn(); render(); return }
    var base = window.GIP_API_BASE || ''
    fetch(base + '/api/bootstrap').then(function (r) { return r.json() }).then(function (b) {
      if (b && Array.isArray(b.profiles)) {
        window.DEMO_DATA.profiles = b.profiles
        render()
      }
    }).catch(function () { fallbackFn(); render() })
  }

  function handleAction(action, el) {
    var prof = currentProfile()
    if (action === 'go-page') {
      state.page = el.getAttribute('data-to') || 'dashboard'
      render()
    } else if (action === 'send-ai-summary') {
      postAgentDraft(buildPublicSummaryDraft(prof))
    } else if (action === 'create-subject') {
      openFormDialog('新建消化道穿孔随访档案',
        '<label>姓名/称呼<input name="name" required placeholder="例如：李先生"></label>' +
        '<label>年龄（岁）<input name="ageYears" type="number" min="0" max="120"></label>' +
        '<label>档案标签<input name="tag" placeholder="例如：抗血管生成穿孔术后随访"></label>' +
        '<label>原发肿瘤与抗血管生成/支架背景<input name="primaryTumorText" placeholder="例如：胃癌 / 贝伐珠单抗或金属支架"></label>',
        function (fd) {
          var payload = {
            name: fd.get('name'),
            ageYears: fd.get('ageYears') ? Number(fd.get('ageYears')) : null,
            tag: fd.get('tag') || '新建消化道穿孔随访档案',
            primaryTumorText: fd.get('primaryTumorText') || ''
          }
          if (window.GIP_LIVE_API) {
            apiPost('/api/subjects', payload).then(function (res) {
              if (res && res.ok) { state.profileId = res.profileKey; refreshFromServer(function () {}); showToast('档案已创建') }
            })
          } else {
            var k = 'gip-' + Date.now().toString(36)
            data().profiles.push({
              id: k, name: payload.name, ageYears: payload.ageYears, tag: payload.tag,
              headline: payload.name + ' 的本机消化道穿孔随访档案', primaryTumorText: payload.primaryTumorText,
              anchorDate: data().TODAY, dashKeys: ['LACTATE', 'PCT', 'CRP', 'ALB'],
              episodes: [], treatments: [], labs: [], meds: [], visitPrep: [], feelings: [], reports: [], docs: [], hospitals: [], savedTrials: []
            })
            state.profileId = k
            render()
            showToast('档案已创建（演示态）')
          }
        })
    } else if (action === 'add-lab') {
      var opts = metricDefs().map(function (d) { return '<option value="' + esc(d.key) + '">' + esc(d.title) + ' (' + esc(d.unit) + ')</option>' }).join('')
      openFormDialog('记录化验与体征指标',
        '<label>指标<select name="metricKey">' + opts + '</select></label>' +
        '<label>数值<input name="value" type="number" step="0.01" required></label>' +
        '<label>补充说明（可选，如引流液性状/气腹状态）<input name="valueText" placeholder="例如：清亮 / 气腹吸收"></label>' +
        '<label>日期<input name="date" type="date" value="' + esc(data().TODAY) + '"></label>' +
        '<label>机构/来源<input name="org" value="患者自录"></label>',
        function (fd) {
          var rec = { metricKey: fd.get('metricKey'), value: Number(fd.get('value')), valueText: fd.get('valueText') || null, date: fd.get('date'), org: fd.get('org') }
          if (window.GIP_LIVE_API) {
            apiPost('/api/records', { kind: 'lab', profileKey: prof.id, payload: rec }).then(function () { refreshFromServer(function () {}); showToast('指标已保存') })
          } else {
            prof.labs = prof.labs || []; prof.labs.push(rec); render(); showToast('指标已保存')
          }
        })
    } else if (action === 'add-episode') {
      openFormDialog('记录消化道穿孔发作与洗脱窗要素',
        '<label>发作/手术日期<input name="episodeDate" type="date" value="' + esc(data().TODAY) + '"></label>' +
        '<label>突发腹痛原话<input name="painNatureVerbatim" placeholder="例如：突发下腹刀割样剧痛，NRS 9分"></label>' +
        '<label>板状腹/腹膜刺激征原话<input name="peritonealSignsVerbatim" placeholder="医生查体原话"></label>' +
        '<label>立位腹平片/CT 游离气体原话<input name="imagingFreegasVerbatim" placeholder="膈下/肠壁外游离气体原话"></label>' +
        '<label>近90天抗血管生成药物<input name="antiAngiogenicDrug" placeholder="例如：贝伐珠单抗（无则留空）"></label>' +
        '<label>末次给药距今天数<input name="daysSinceLastDose" type="number" min="0" placeholder="例如：11"></label>',
        function (fd) {
          var rec = {
            episodeDate: fd.get('episodeDate'),
            painNatureVerbatim: fd.get('painNatureVerbatim') || '',
            peritonealSignsVerbatim: fd.get('peritonealSignsVerbatim') || '',
            imagingFreegasVerbatim: fd.get('imagingFreegasVerbatim') || '',
            antiAngiogenicDrug: fd.get('antiAngiogenicDrug') || null,
            daysSinceLastDose: fd.get('daysSinceLastDose') ? Number(fd.get('daysSinceLastDose')) : null,
            npoRedlineNote: '已核对：NPO 绝对禁食禁水，严禁灌肠/泻药/止痛药掩盖体征',
            washoutRedlineNote: '已核对：穿孔后永久停用抗血管生成药，择期手术须≥28天洗脱窗'
          }
          if (window.GIP_LIVE_API) {
            apiPost('/api/records', { kind: 'episode', profileKey: prof.id, payload: rec }).then(function () { refreshFromServer(function () {}); showToast('发作记录已保存') })
          } else {
            prof.episodes = prof.episodes || []; prof.episodes.push(rec); render(); showToast('发作记录已保存')
          }
        })
    } else if (action === 'add-treatment') {
      openFormDialog('记录穿孔治疗泳道事件',
        '<label>泳道类型<select name="courseKind"><option value="npo_ng">NPO + 胃肠减压</option><option value="abx_broad">广谱抗感染（G-/厌氧菌）</option><option value="surgery_repair">急诊修补/造瘘与还纳评估</option><option value="nutrition_tpn_en">TPN 向 EN 营养过渡</option></select></label>' +
        '<label>简短标签（用于泳道）<input name="title" required placeholder="例如：TPN→EN过渡"></label>' +
        '<label>完整方案原话<input name="regimenText" placeholder="药物剂量/营养热卡与途径"></label>' +
        '<label>开始日期<input name="startDate" type="date" value="' + esc(data().TODAY) + '"></label>',
        function (fd) {
          var rec = { courseKind: fd.get('courseKind'), title: fd.get('title'), regimenText: fd.get('regimenText'), startDate: fd.get('startDate'), statusText: '进行中' }
          if (window.GIP_LIVE_API) {
            apiPost('/api/records', { kind: 'treatment', profileKey: prof.id, payload: rec }).then(function () { refreshFromServer(function () {}); showToast('治疗事件已保存') })
          } else {
            prof.treatments = prof.treatments || []; prof.treatments.push(rec); render(); showToast('治疗事件已保存')
          }
        })
    } else if (action === 'add-med') {
      openFormDialog('记录在用/停用药物',
        '<label>药物名称<input name="name" required></label><label>医嘱用法或永久停用标记<input name="schedule"></label>',
        function (fd) {
          var rec = { name: fd.get('name'), schedule: fd.get('schedule'), since: data().TODAY }
          if (window.GIP_LIVE_API) {
            apiPost('/api/records', { kind: 'med', profileKey: prof.id, payload: rec }).then(function () { refreshFromServer(function () {}); showToast('用药已保存') })
          } else { prof.meds = prof.meds || []; prof.meds.push(rec); render() }
        })
    } else if (action === 'add-hospital') {
      openFormDialog('登记就诊医院',
        '<label>医院名称<input name="name" required></label><label>科室<input name="dept"></label><label>联系方式<input name="contact"></label>',
        function (fd) {
          var rec = { name: fd.get('name'), dept: fd.get('dept'), contact: fd.get('contact') }
          if (window.GIP_LIVE_API) {
            apiPost('/api/hospitals', { profileKey: prof.id, name: rec.name, dept: rec.dept, contact: rec.contact }).then(function () { refreshFromServer(function () {}); showToast('医院已保存') })
          } else { prof.hospitals = prof.hospitals || []; prof.hospitals.push(rec); render() }
        })
    } else if (action === 'add-doc') {
      openFormDialog('登记报告原件',
        '<label>资料名称<input name="name" required></label><label>类型<input name="docType" value="影像/造影/检验原件"></label>',
        function (fd) {
          var rec = { name: fd.get('name'), docType: fd.get('docType'), docDate: data().TODAY, state: '已登记' }
          if (window.GIP_LIVE_API) {
            apiPost('/api/records', { kind: 'doc', profileKey: prof.id, payload: rec }).then(function () { refreshFromServer(function () {}); showToast('原件已登记') })
          } else { prof.docs = prof.docs || []; prof.docs.push(rec); render() }
        })
    } else if (action === 'add-visit-prep') {
      openFormDialog('新增外科/肿瘤科 MDT 待问问题',
        '<label>问题内容<textarea name="content" rows="3" required></textarea></label><label>来源标签<input name="sourceRef" value="MDT沟通"></label>',
        function (fd) {
          var rec = { kind: 'question', content: fd.get('content'), sourceRef: fd.get('sourceRef'), addedOn: data().TODAY, selectedForExport: true }
          if (window.GIP_LIVE_API) {
            apiPost('/api/records', { kind: 'visit_prep', profileKey: prof.id, payload: rec }).then(function () { refreshFromServer(function () {}); showToast('问题已保存') })
          } else { prof.visitPrep = prof.visitPrep || []; prof.visitPrep.push(rec); render() }
        })
    } else if (action === 'add-feeling') {
      openFormDialog('记一条私密感受（三出口隔离）',
        '<label>主题<input name="topic" placeholder="例如：禁食饥饿或造口护理担忧"></label><label>内容<textarea name="body" rows="3" required></textarea></label>',
        function (fd) {
          var rec = { kind: 'feel', topic: fd.get('topic'), body: fd.get('body'), notedOn: data().TODAY, author: '患者自述', private: true }
          if (window.GIP_LIVE_API) {
            apiPost('/api/records', { kind: 'feeling', profileKey: prof.id, payload: rec }).then(function () { refreshFromServer(function () {}); showToast('私密感受已保存') })
          } else { prof.feelings = prof.feelings || []; prof.feelings.push(rec); render() }
        })
    } else if (action === 'run-local-extract') {
      var ta = $('#local-extract-text')
      var txt = ta ? ta.value : ''
      if (!txt.trim()) { showToast('请先粘贴化验单文本'); return }
      if (window.GIP_LIVE_API) {
        apiPost('/api/mineru/import', { profileKey: prof.id, files: [{ name: 'paste.txt', size: txt.length }] })
          .then(function (imp) {
            return apiPost('/api/mineru/extract-local', { batchRowId: imp.batchRowId, name: 'paste.txt', text: txt })
          }).then(function (ext) {
            state.lastImportCandidates = ext.candidates || []
            render()
            showToast(ext.note || '抽取完成')
          })
      } else {
        showToast('原型演示态未连接本机 SQLite，请启动服务端后执行抽取入库')
      }
    } else if (action === 'verify-candidate') {
      var cid = Number(el.getAttribute('data-cid'))
      if (window.GIP_LIVE_API && cid) {
        apiPost('/api/mineru/verify', { profileKey: prof.id, acceptIds: [cid] }).then(function (res) {
          state.lastImportCandidates = state.lastImportCandidates.filter(function (c) { return c.candidateId !== cid })
          refreshFromServer(function () {})
          showToast(res.note || '已核对入库')
        })
      }
    }
  }

  function render() {
    var ps = data().profiles || []
    var prof = currentProfile()
    var sel = $('#profile-select')
    if (sel) {
      sel.innerHTML = ps.map(function (p) {
        return '<option value="' + esc(p.id) + '"' + (p.id === prof.id ? ' selected' : '') + '>' + esc(p.name) + (p.ageYears ? '（' + p.ageYears + '岁）' : '') + '</option>'
      }).join('')
    }
    var meta = $('#profile-meta')
    if (meta) meta.textContent = prof.tag || ''

    var verEl = $('#app-version'), buildEl = $('#app-build'), chipEl = $('#ver-chip')
    if (verEl) verEl.textContent = APP_INFO.version
    if (buildEl) buildEl.textContent = APP_INFO.build
    if (chipEl) chipEl.textContent = APP_INFO.version

    var nav = $('#nav')
    if (nav) {
      nav.innerHTML = NAV_ITEMS.map(function (it) {
        return '<button type="button" class="nav-item' + (state.page === it.key ? ' active' : '') + '" data-nav="' + it.key + '">' +
          '<strong>' + esc(it.label) + '</strong><span>' + esc(it.sub) + '</span></button>'
      }).join('')
    }

    var curNav = NAV_ITEMS.filter(function (n) { return n.key === state.page })[0] || NAV_ITEMS[0]
    var pt = $('#page-title'), psEl = $('#page-sub')
    if (pt) pt.textContent = curNav.label
    if (psEl) psEl.textContent = curNav.sub

    var curSub = state.sub[curNav.key] || curNav.subs[0].key
    var subtabs = $('#subtabs')
    if (subtabs) {
      subtabs.innerHTML = curNav.subs.map(function (s) {
        return '<button type="button" role="tab" class="subtab' + (curSub === s.key ? ' active' : '') + '" aria-selected="' + (curSub === s.key ? 'true' : 'false') + '" data-sub="' + s.key + '">' + esc(s.label) + '</button>'
      }).join('')
    }

    var main = $('#main')
    if (main) {
      if (state.page === 'dashboard') main.innerHTML = renderDashboard(prof, curSub)
      else if (state.page === 'metrics') main.innerHTML = renderMetrics(prof, curSub)
      else if (state.page === 'timeline') main.innerHTML = renderTimeline(prof, curSub)
      else if (state.page === 'treatment') main.innerHTML = renderTreatment(prof, curSub)
      else if (state.page === 'care') main.innerHTML = renderCare(prof, curSub)
      else if (state.page === 'trials') main.innerHTML = renderTrials(prof, curSub)
      else if (state.page === 'records') main.innerHTML = renderRecords(prof, curSub)
      else if (state.page === 'visits') main.innerHTML = renderVisits(prof, curSub)
    }
  }

  function bindEvents() {
    document.addEventListener('click', function (ev) {
      var navBtn = ev.target.closest('[data-nav]')
      if (navBtn) { state.page = navBtn.getAttribute('data-nav'); render(); return }

      var subBtn = ev.target.closest('[data-sub]')
      if (subBtn) { state.sub[state.page] = subBtn.getAttribute('data-sub'); render(); return }

      var flipCard = ev.target.closest('[data-flip]')
      if (flipCard) {
        var k = flipCard.getAttribute('data-flip')
        state.flipped[k] = !state.flipped[k]
        flipCard.classList.toggle('flipped', state.flipped[k])
        return
      }

      var dot = ev.target.closest('[data-pin-metric]')
      if (dot) {
        var mk = dot.getAttribute('data-pin-metric'), idx = Number(dot.getAttribute('data-pin-idx'))
        var def = defOf(mk), rows = labsFor(currentProfile(), mk, state.range)
        if (def && rows[idx]) {
          state.pinnedPoint = { title: shortTitleOf(def), date: rows[idx].date, value: fmtNum(rows[idx].value, def.decimals), unit: def.unit, valueText: rows[idx].valueText || '', org: rows[idx].org }
          render()
        }
        return
      }

      var actBtn = ev.target.closest('[data-action]')
      if (actBtn) { handleAction(actBtn.getAttribute('data-action'), actBtn); return }
    })

    document.addEventListener('change', function (ev) {
      var t = ev.target
      if (t.id === 'profile-select') {
        state.profileId = t.value
        var prof = currentProfile()
        state.sel = (prof.dashKeys && prof.dashKeys.length) ? prof.dashKeys.slice() : ['LACTATE', 'PCT', 'CRP', 'PAIN_NRS']
        state.pinnedPoint = null
        render()
      } else if (t.id === 'chart-range') {
        state.range = t.value; render()
      } else if (t.id === 'toggle-episodes') {
        state.showEpisodes = t.checked; render()
      } else if (t.hasAttribute('data-pick-metric')) {
        var k = t.getAttribute('data-pick-metric')
        var idx = state.sel.indexOf(k)
        if (t.checked && idx < 0) state.sel.push(k)
        if (!t.checked && idx >= 0) state.sel.splice(idx, 1)
        render()
      } else if (t.id === 'trial-type') { state.trialPrefs.type = t.value; render()
      } else if (t.id === 'trial-region') { state.trialPrefs.region = t.value; render()
      } else if (t.id === 'trial-phase') { state.trialPrefs.phase = t.value; render() }
    })

    document.addEventListener('input', function (ev) {
      if (ev.target.id === 'trial-kw') { state.trialPrefs.keyword = ev.target.value; render() }
    })

    if ($('#btn-theme')) $('#btn-theme').onclick = function () {
      state.themeIdx = (state.themeIdx + 1) % THEMES.length
      document.documentElement.setAttribute('data-theme', THEMES[state.themeIdx])
    }
    if ($('#btn-font')) $('#btn-font').onclick = function () {
      state.largeFont = !state.largeFont
      document.body.classList.toggle('large', state.largeFont)
    }
    if ($('#btn-menu')) $('#btn-menu').onclick = function () {
      var sb = $('#sidebar'); if (sb) sb.classList.toggle('open')
    }
    if ($('#agent-toggle')) $('#agent-toggle').onclick = function () {
      var p = $('#agent-pane'); if (p) p.classList.toggle('collapsed')
    }
    if ($('#btn-agent-close')) $('#btn-agent-close').onclick = function () {
      var p = $('#agent-pane'); if (p) p.classList.add('collapsed')
    }
    if ($('#btn-agent-send')) $('#btn-agent-send').onclick = function () {
      var inp = $('#agent-input'), body = $('#agent-body')
      if (!inp || !body || !inp.value.trim()) return
      var txt = inp.value.trim()
      body.innerHTML += '<div class="agent-msg user">' + esc(txt) + '</div>' +
        '<div class="agent-msg bot">（演示模式）已收到脱敏复诊草稿；在 DSH Desktop 宿主态中，右侧将直接承接原生 AI 对话引擎。</div>'
      inp.value = ''
      body.scrollTop = body.scrollHeight
    }
    if ($('#dialog-close')) $('#dialog-close').onclick = function () { $('#dialog').close() }
    if ($('#dialog-cancel')) $('#dialog-cancel').onclick = function () { $('#dialog').close() }
  }

  window.GIP_APP = {
    info: APP_INFO,
    state: state,
    render: render
  }

  document.addEventListener('DOMContentLoaded', function () {
    bindEvents()
    render()
  })
})()


/* ── 开发版/宿主态数据源（scripts/migrate-public.mjs 注入点；原型无此块）── */
;(function () {
  var apiBase = "__API_BASE__"
  if (location.protocol === 'file:') return
  if (window.parent !== window) {
    var dieIds = ['agent-pane', 'agent-splitter', 'agent-toggle']
    for (var i = 0; i < dieIds.length; i++) {
      var dead = document.getElementById(dieIds[i])
      if (dead && dead.parentNode) dead.parentNode.removeChild(dead)
    }
  }
  window.GIP_API_BASE = apiBase
  fetch(apiBase + '/api/bootstrap').then(function (r) {
    if (!r.ok) throw new Error('HTTP ' + r.status)
    return r.json()
  }).then(function (b) {
    if (!b || !Array.isArray(b.profiles) || !b.profiles.length || b.TODAY == null) throw new Error('bootstrap 形状不符')
    window.GIP_LIVE_API = true
    window.DEMO_DATA.TODAY = b.TODAY
    window.DEMO_DATA.profiles = b.profiles
    if (Array.isArray(b.METRIC_DEFS) && b.METRIC_DEFS.length) window.DEMO_DATA.METRIC_DEFS = b.METRIC_DEFS
    if (Array.isArray(b.METRIC_GROUPS) && b.METRIC_GROUPS.length) window.DEMO_DATA.METRIC_GROUPS = b.METRIC_GROUPS
    var app = window.GIP_APP
    if (app && app.render) {
      app.state.profileId = b.profiles[0].id
      app.render()
    }
  }).catch(function (e) {
    console.warn('[giperfpal] bootstrap 不可用，继续使用演示数据：', String((e && e.message) || e))
  })
  fetch(apiBase + '/api/trials').then(function (r) {
    return r.ok ? r.json() : null
  }).then(function (t) {
    if (t && Array.isArray(t.records) && t.records.length && window.GIP_APP) {
      window.GIP_APP.state.trialRecords = t.records
      if (t.total) window.GIP_APP.state.trialSnapshotTotal = t.total
      if (window.GIP_APP.state.page === 'trials') window.GIP_APP.render()
    }
  }).catch(function () {})
})()
