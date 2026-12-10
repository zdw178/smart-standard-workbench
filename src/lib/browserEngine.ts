import * as XLSX from 'xlsx';
import { SCENARIOS } from '../../shared/scenarios.mjs';
import { compareStandardCostsClient } from './costClient';
import type {
  AgentStep,
  ClauseSelectionMap,
  CostParams,
  HybridPlanResult,
  ModelConfigStatus,
  SavedNegotiationPlan,
  ScenarioData,
  StandardDoc,
} from '../types/domain';

const CUSTOM_DOCS_KEY = 'smart_std_custom_docs_v1';
const BROWSER_LLM_KEY = 'smart_std_browser_llm_v1';
const SAVED_PLANS_KEY = 'smart_std_negotiation_plans_v2';

export function loadSavedNegotiationPlans(): SavedNegotiationPlan[] {
  try {
    const raw = localStorage.getItem(SAVED_PLANS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSavedNegotiationPlans(plans: SavedNegotiationPlan[]): void {
  try {
    localStorage.setItem(SAVED_PLANS_KEY, JSON.stringify(plans.slice(0, 16)));
  } catch {
    // ignore quota
  }
}

export interface BrowserLlmConfig {
  baseUrl: string;
  model: string;
  apiKey: string;
}

export function getPresetScenarios(): ScenarioData[] {
  return SCENARIOS;
}

export function loadBrowserCustomDocs(): StandardDoc[] {
  try {
    const raw = localStorage.getItem(CUSTOM_DOCS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveBrowserCustomDocs(docs: StandardDoc[]): void {
  try {
    localStorage.setItem(CUSTOM_DOCS_KEY, JSON.stringify(docs.slice(0, 20)));
  } catch {
    // 忽略配额限制
  }
}

export function loadBrowserLlmConfig(): BrowserLlmConfig {
  try {
    const raw = localStorage.getItem(BROWSER_LLM_KEY);
    if (!raw) {
      return { baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat', apiKey: '' };
    }
    const parsed = JSON.parse(raw);
    return {
      baseUrl: parsed.baseUrl || 'https://api.deepseek.com/v1',
      model: parsed.model || 'deepseek-chat',
      apiKey: parsed.apiKey || '',
    };
  } catch {
    return { baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat', apiKey: '' };
  }
}

export function saveBrowserLlmConfig(cfg: BrowserLlmConfig): void {
  try {
    localStorage.setItem(BROWSER_LLM_KEY, JSON.stringify(cfg));
  } catch {
    // ignore
  }
}

export function maskApiKey(key: string): string {
  if (!key) return '';
  if (key.length <= 8) return '****';
  return `${key.slice(0, 4)}••••${key.slice(-4)}`;
}

export function browserConfigToStatus(cfg: BrowserLlmConfig): ModelConfigStatus {
  return {
    configured: Boolean(cfg.apiKey),
    provider: 'browser_local',
    baseUrl: cfg.baseUrl,
    model: cfg.model,
    apiKeyMasked: maskApiKey(cfg.apiKey),
    port: 0,
  };
}

/**
 * 浏览器端纯前端文档解析（支持 TXT / MD / CSV / XLSX / XLS / DOCX）
 * 用于云端纯静态 / Serverless 托管时，零后端依赖实现拖拽即用！
 */
export async function parseStandardInBrowser(file: File): Promise<StandardDoc> {
  const name = file.name;
  const ext = name.slice(name.lastIndexOf('.')).toLowerCase();
  let text = '';

  if (ext === '.txt' || ext === '.md' || ext === '.csv') {
    text = (await file.text()).trim();
  } else if (ext === '.xlsx' || ext === '.xls') {
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array' });
    const parts: string[] = [];
    for (const sheetName of wb.SheetNames) {
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], {
        header: 1,
        defval: '',
      }) as unknown[][];
      parts.push(`【工作表：${sheetName}】`);
      for (const row of rows) {
        const line = row
          .map((c) => String(c ?? '').trim())
          .filter(Boolean)
          .join(' | ');
        if (line) parts.push(line);
      }
    }
    text = parts.join('\n').trim();
  } else if (ext === '.docx') {
    const buf = await file.arrayBuffer();
    const mod = (await import('mammoth/mammoth.browser.min.js')) as unknown as {
      default?: { extractRawText: (i: { arrayBuffer: ArrayBuffer }) => Promise<{ value: string }> };
      extractRawText?: (i: { arrayBuffer: ArrayBuffer }) => Promise<{ value: string }>;
    };
    const fn = mod.default?.extractRawText || mod.extractRawText;
    if (!fn) throw new Error('浏览器端 Word 解析器加载失败');
    const res = await fn({ arrayBuffer: buf });
    text = (res.value || '').trim();
  } else if (ext === '.pdf') {
    throw new Error('在线纯静态演示模式暂支持 Word (.docx)、Excel (.xlsx/.csv) 和 TXT 文件直接解析；PDF 文档请转为 .docx 或在本机版导入。');
  } else {
    throw new Error(`暂不支持该文件格式 (${ext})，请上传 DOCX、XLSX、CSV 或 TXT 文件`);
  }

  if (!text || text.length < 10) {
    throw new Error('未能从文件中提取到有效文字内容，请确认文件非空。');
  }

  const baseName = name.replace(/\.[^.]+$/, '').trim();
  const cleanText = text.replace(/\r\n/g, '\n');

  const codeMatch = cleanText.match(
    /\b((?:GB\/T|GB|NY\/T|QB\/T|DB\d+\/T?|Q\/[A-Z0-9\u4e00-\u9fa5]+|ISO|CUST-[A-Z]+)\s*[A-Z0-9.\-]{2,20})/i
  );
  const code = codeMatch
    ? codeMatch[1].replace(/\s+/g, ' ').trim()
    : `CUSTOM-${Date.now().toString().slice(-4)}`;

  let tier: StandardDoc['tier'] = 'custom';
  let tierLabel = '导入文档标准';
  if (/^GB\b|^GB\/T/i.test(code)) {
    tier = 'national';
    tierLabel = '国家标准 (导入)';
  } else if (/^NY|^QB|^DB|^ISO/i.test(code)) {
    tier = 'industry';
    tierLabel = '行业/地方标准 (导入)';
  } else if (/^Q\//i.test(code) || /企标|内控/.test(baseName + cleanText.slice(0, 300))) {
    tier = 'enterprise';
    tierLabel = '企业标准 (导入)';
  } else if (/客户|商超|定制|准入|CUST/i.test(baseName + cleanText.slice(0, 300))) {
    tier = 'customer';
    tierLabel = '客户定制标准 (导入)';
  }

  const metricPatterns = [
    { item: '蛋白质含量', dimension: '理化指标', regex: /(蛋白质[^。\n；;]{0,35}(?:≥|>=|>|≤|<=|不低于)?\s*\d+(?:\.\d+)?\s*(?:g\/100g|%|g\/100mL)?)/i },
    { item: '脂肪含量', dimension: '理化指标', regex: /(脂肪[^。\n；;]{0,35}(?:≥|>=|>|≤|<=|不低于)?\s*\d+(?:\.\d+)?\s*(?:g\/100g|%|g\/100mL)?)/i },
    { item: '非脂乳固体', dimension: '理化指标', regex: /(非脂乳固体[^。\n；;]{0,35}\d+(?:\.\d+)?\s*(?:g\/100g|%)?)/i },
    { item: '酸度', dimension: '理化指标', regex: /(酸度[^。\n；;]{0,30}\d+(?:\.\d+)?(?:\s*[~～\-]\s*\d+(?:\.\d+)?)?\s*°?T?)/i },
    { item: '菌落总数', dimension: '微生物安全', regex: /(菌落总数[^。\n；;]{0,60})/i },
    { item: '大肠菌群', dimension: '微生物安全', regex: /(大肠菌群[^。\n；;]{0,50})/i },
    { item: '体细胞数', dimension: '理化指标', regex: /(体细胞[^。\n；;]{0,40})/i },
    { item: '杀菌/温度控制', dimension: '工艺冷链', regex: /((?:杀菌|巴氏|冷链|贮存温度|冷藏)[^。\n；;]{0,45}\d+\s*℃[^。\n；;]{0,25})/i },
    { item: '抽检/检验频次', dimension: '检验抽样', regex: /((?:抽检|抽样|每批|逐批|检验)[^。\n；;]{0,50})/i },
  ];

  const extractedMetrics: NonNullable<StandardDoc['extractedMetrics']> = [];
  for (const mp of metricPatterns) {
    const m = cleanText.match(mp.regex);
    if (m && m[1]) {
      const snippet = m[1].replace(/\s+/g, ' ').trim();
      extractedMetrics.push({
        item: mp.item,
        dimension: mp.dimension,
        value: snippet.slice(0, 48),
        snippet,
      });
    }
  }

  let rawMaterialDeltaPerTon = 0;
  let samplesPerBatch = 6;
  let extraLabFeePerBatch = 500;
  let packagingMultiplier = 1.04;
  let coldChainExtraPerTon = 75;

  const proteinNumMatch = cleanText.match(/蛋白质[^0-9]{0,15}(\d+(?:\.\d+)?)/);
  if (proteinNumMatch) {
    const pVal = parseFloat(proteinNumMatch[1]);
    if (pVal >= 3.5 && pVal <= 6.0) rawMaterialDeltaPerTon = Math.round((pVal - 3.2) * 1150);
    else if (pVal > 0 && pVal < 3.0) rawMaterialDeltaPerTon = -150;
  }
  if (/逐批|PCR|快检|n=10|10\s*样/i.test(cleanText)) {
    samplesPerBatch = 10;
    extraLabFeePerBatch = 1450;
  }
  if (/ESL|高阻隔|2[~～\-]4\s*℃|IoT/i.test(cleanText)) {
    packagingMultiplier = 1.2;
    coldChainExtraPerTon = 175;
  }

  const yearMatch = code.match(/(20\d{2})/) || cleanText.slice(0, 500).match(/(20\d{2})\s*版/);
  const version = yearMatch ? `${yearMatch[1]} 版` : '浏览器导入版';

  return {
    id: `std-up-${Date.now()}`,
    code,
    name: baseName,
    shortLabel: `${baseName.slice(0, 12)} (导入)`,
    tier,
    tierLabel,
    version,
    effectiveDate: new Date().toISOString().slice(0, 10),
    applicableProducts: ['自动识别导入标准'],
    sourceType: 'uploaded',
    fileName: name,
    uploadedAt: new Date().toISOString(),
    charCount: cleanText.length,
    extractedMetrics,
    costProfile: {
      rawMaterialDeltaPerTon,
      rawMaterialNote:
        extractedMetrics.length > 0
          ? `基于浏览器端自动抽取的 ${extractedMetrics.length} 项条款指标生成的初始成本参数`
          : '已导入浏览器本地库并可用于 AI 问答，可在测算沙盘微调参数',
      samplesPerBatch,
      extraLabFeePerBatch,
      thirdPartyAuditMonthly: tier === 'customer' ? 12000 : 3000,
      packagingMultiplier,
      energyMultiplier: 1.06,
      coldChainExtraPerTon,
      extraScrapRatePct: 0.08,
      complianceRiskScore: tier === 'customer' ? 52 : 28,
      complianceRiskBufferPerTon: 40,
    },
    fullTextExcerpt: cleanText.slice(0, 12000),
  };
}

/**
 * 浏览器端直接运行智能体（纯静态托管如 Cloudflare Pages 时的完整能力兜底，支持直连 DeepSeek 或本地推理）
 */
export async function runAgentInBrowser(payload: {
  scenario: ScenarioData;
  baselineStd: StandardDoc;
  targetStd: StandardDoc;
  params: CostParams;
  uploadedDocs: StandardDoc[];
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  question: string;
}): Promise<{
  reply: string;
  mode: 'live_llm' | 'smart_engine';
  modelName: string;
  steps: AgentStep[];
}> {
  const { scenario, baselineStd, targetStd, params, uploadedDocs, history, question } = payload;
  const comparison = compareStandardCostsClient(baselineStd, targetStd, params);
  const stricterClauses = scenario.clauses.filter((c) => {
    const b = c.values[baselineStd.id];
    const t = c.values[targetStd.id];
    return b && t && b.display !== t.display;
  });
  const topDriver = comparison.drivers[0];

  const steps: AgentStep[] = [
    {
      id: 'step-1',
      tool: 'recall_standards',
      title: '智能召回适用标准栈',
      detail: `已锁定「${scenario.shortName}」场景：基准 ${baselineStd.code} vs 目标 ${targetStd.code}`,
      status: 'done',
      durationMs: 110,
    },
    {
      id: 'step-2',
      tool: 'diff_clauses',
      title: '交叉比对条款与原文依据',
      detail: `识别出 ${stricterClauses.length} 项关键差异条款（覆盖理化、微生物、工艺冷链与抽检）`,
      status: 'done',
      durationMs: 165,
    },
    {
      id: 'step-3',
      tool: 'run_cost_engine',
      title: '调用确定性成本测算引擎',
      detail: `单吨综合成本差 ${comparison.deltaPerTon.total >= 0 ? '+' : ''}${
        comparison.deltaPerTon.total
      } 元/吨，年化影响 ${comparison.deltaAnnualWan >= 0 ? '+' : ''}${
        comparison.deltaAnnualWan
      } 万元（最大驱动：${topDriver.label}）`,
      status: 'done',
      durationMs: 80,
    },
  ];

  // 如果用户在浏览器端填了 API Key，尝试直连 OpenAI 兼容接口（如 DeepSeek）
  const browserCfg = loadBrowserLlmConfig();
  if (browserCfg.apiKey && browserCfg.baseUrl && browserCfg.model) {
    const baseUrl = browserCfg.baseUrl.replace(/\/+$/, '');
    const endpoint = baseUrl.endsWith('/chat/completions')
      ? baseUrl
      : `${baseUrl}/chat/completions`;
    const systemPrompt = `你是「智标决策工作台」的乳品与食品工厂标准与成本决策智能体顾问，正在辅助高管做决策。所有金额严格使用确定性成本引擎给出的数字，不得编造或提及具体公司名。
【场景】${scenario.name} | 基准：${baselineStd.code} vs 目标：${targetStd.code}
【参数】年产 ${params.annualTons} 吨，单批 ${params.batchSizeTons} 吨，基准原奶价 ${params.rawMilkPricePerTon} 元/吨
【精确核算结果】单吨总差额 ${comparison.deltaPerTon.total} 元/吨（增幅 ${comparison.marginImpactPct}%），年度差额 ${comparison.deltaAnnualWan} 万元，最低保本溢价 ${comparison.requiredPricePremiumPct}%；驱动排序：${comparison.drivers.map((d) => `${d.label}(${d.deltaPerTon}元/吨)`).join(' > ')}
【核心差异条款】\n${stricterClauses.map((c) => `- ${c.item}: ${c.values[baselineStd.id]?.display || '-'} -> ${c.values[targetStd.id]?.display || '-'} (${c.impactSummary})`).join('\n')}${
      uploadedDocs.length > 0
        ? `\n【自传文档】${uploadedDocs.map((d) => `${d.name}(${d.code}): ${d.fullTextExcerpt.slice(0, 800)}`).join('\n')}`
        : ''
    }`;

    const startedAt = Date.now();
    try {
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${browserCfg.apiKey}`,
        },
        body: JSON.stringify({
          model: browserCfg.model,
          messages: [
            { role: 'system', content: systemPrompt },
            ...history.slice(-6),
            { role: 'user', content: question },
          ],
          temperature: 0.25,
          max_tokens: 4096,
        }),
      });
      if (resp.ok) {
        const data = await resp.json();
        const msg = data?.choices?.[0]?.message || {};
        const content = String(msg.content || '').trim() || String(msg.reasoning_content || '').trim();
        if (content) {
          steps.push({
            id: 'step-4',
            tool: 'synthesize_decision',
            title: `在线大模型推理完成 (${browserCfg.model})`,
            detail: '已结合真实条款出处与精确成本账生成决策报告',
            status: 'done',
            durationMs: Date.now() - startedAt,
          });
          return { reply: content, mode: 'live_llm', modelName: browserCfg.model, steps };
        }
      }
    } catch {
      // 网络或 CORS 失败时静默降级至本地智能决策引擎
    }
  }

  // 本地智能决策引擎兜底（确保纯静态托管零翻车）
  const sign = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
  const fmtWan = (n: number) => `${n >= 0 ? '+' : ''}${n.toFixed(1)} 万元`;
  const dTon = comparison.deltaPerTon;
  const top3 = comparison.drivers.slice(0, 3);
  const q = question.toLowerCase();

  let reply = '';
  if (/省|折中|谈判|维持|豁免|如果只|部分采纳|调低/.test(q)) {
    const rawSavePerTon = Math.max(0, dTon.rawMaterial);
    const rawSaveAnnualWan = Math.round((rawSavePerTon * params.annualTons) / 1000) / 10;
    const remPerTon = Math.round((dTon.total - rawSavePerTon) * 100) / 100;
    const remAnnualWan = Math.round((remPerTon * params.annualTons) / 1000) / 10;
    reply = `### 方案折中与商务谈判测算结论\n\n基于当前沙盘参数（年产 **${params.annualTons.toLocaleString()} 吨**）：\n1. **接受微生物与冷链严控，理化/原料维持基准企标**：可削减原料增量 **${rawSavePerTon.toFixed(1)} 元/吨**，年省约 **${rawSaveAnnualWan.toFixed(1)} 万元/年**，净新增成本回落至 **${sign(remPerTon)} 元/吨（${fmtWan(remAnnualWan)}）**。\n2. **建议优先谈判松动项**：${top3[0].label}（影响 **${sign(top3[0].deltaPerTon)} 元/吨**）；**建议保留项**：微生物与冷链追溯红线。`;
  } else if (/溢价|定价|保本|售价|毛利|覆盖/.test(q)) {
    const suggestPrice = Math.round(
      params.productWholesalePricePerTon + Math.max(0, dTon.total) * 1.15
    );
    reply = `### 渠道溢价与盈亏平衡测算\n\n- **最低保本溢价线**：单吨成本变化 **${sign(dTon.total)} 元/吨**，渠道结算价至少需上浮 **+${comparison.requiredPricePremiumPct}%**；\n- **建议报价锚点（含 15% 安全边际）**：出厂均价不低于 **${suggestPrice.toLocaleString()} 元/吨**；\n- **核心成本吃利项**：${top3[0].label}（${sign(top3[0].deltaPerTon)} 元/吨）、${top3[1].label}（${sign(top3[1].deltaPerTon)} 元/吨）。`;
  } else {
    reply = `### 「${scenario.shortName}」标准切换综合决策分析\n\n已完成 **${baselineStd.code}** → **${targetStd.code}** 交叉比对与确定性成本核算（年产 **${params.annualTons.toLocaleString()} 吨**）：\n\n#### 1. 核心成本总账\n- **单吨综合成本变化**：**${sign(dTon.total)} 元/吨**（增幅 ${sign(comparison.marginImpactPct)}%）\n- **年度总成本差额**：**${fmtWan(comparison.deltaAnnualWan)}**\n- **最低保本渠道溢价**：**${sign(comparison.requiredPricePremiumPct)}%**\n\n#### 2. 前三大成本驱动项\n1. **${top3[0].label}**：**${sign(top3[0].deltaPerTon)} 元/吨**（年化 ${fmtWan(top3[0].deltaAnnual / 10000)}）\n2. **${top3[1].label}**：**${sign(top3[1].deltaPerTon)} 元/吨**（年化 ${fmtWan(top3[1].deltaAnnual / 10000)}）\n3. **${top3[2].label}**：**${sign(top3[2].deltaPerTon)} 元/吨**（年化 ${fmtWan(top3[2].deltaAnnual / 10000)}）\n\n#### 3. 重点加严条款依据\n${stricterClauses.slice(0, 3).map((c) => `- **${c.item}**：\`${c.values[baselineStd.id]?.display || '-'}\` → \`${c.values[targetStd.id]?.display || '-'}\`（${c.values[targetStd.id]?.citation || targetStd.code}）`).join('\n')}`;
  }

  steps.push({
    id: 'step-4',
    tool: 'synthesize_decision',
    title: '运行本地智能决策推理引擎',
    detail: '基于精确条款映射与实时成本沙盘生成建议（可在右上角随时填入 API Key）',
    status: 'done',
    durationMs: 120,
  });

  return {
    reply,
    mode: 'smart_engine',
    modelName: '本地决策推理引擎',
    steps,
  };
}
