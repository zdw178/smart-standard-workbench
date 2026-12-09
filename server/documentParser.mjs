import fs from 'node:fs/promises';
import path from 'node:path';
import mammoth from 'mammoth';
import * as XLSX from 'xlsx';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

/**
 * 延迟加载 pdf-parse/lib/pdf-parse.js，避开 pdf-parse 入口文件自动读取测试 PDF 的已知坑
 */
async function extractPdfText(buffer) {
  const pdfParse = require('pdf-parse/lib/pdf-parse.js');
  const data = await pdfParse(buffer);
  return {
    text: (data.text || '').trim(),
    pages: data.numpages || 1,
  };
}

/**
 * 从上传的文件提取纯文本（支持 PDF / DOCX / TXT / MD / XLSX / CSV）
 */
export async function extractDocumentText(filePath, originalName) {
  const ext = path.extname(originalName).toLowerCase();
  const buffer = await fs.readFile(filePath);

  if (ext === '.txt' || ext === '.md' || ext === '.csv') {
    const text = buffer.toString('utf8').trim();
    return { text, format: ext.slice(1).toUpperCase(), pages: 1 };
  }

  if (ext === '.docx') {
    const result = await mammoth.extractRawText({ buffer });
    return { text: (result.value || '').trim(), format: 'DOCX', pages: 1 };
  }

  if (ext === '.pdf') {
    const res = await extractPdfText(buffer);
    return { text: res.text, format: 'PDF', pages: res.pages };
  }

  if (ext === '.xlsx' || ext === '.xls') {
    const wb = XLSX.read(buffer, { type: 'buffer' });
    const parts = [];
    for (const sheetName of wb.SheetNames) {
      const sheet = wb.Sheets[sheetName];
      const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
      parts.push(`【工作表：${sheetName}】`);
      for (const row of rows) {
        const line = row.map((c) => String(c ?? '').trim()).filter(Boolean).join(' | ');
        if (line) parts.push(line);
      }
    }
    return { text: parts.join('\n').trim(), format: 'EXCEL', pages: wb.SheetNames.length };
  }

  throw new Error(`暂不支持该文件格式 (${ext})，请上传 PDF、DOCX、TXT、CSV 或 XLSX 文件`);
}

/**
 * 自动从文本中提取标准编号、类别、核心乳品/食品指标与原文依据
 * 实现“拖拽上传即入库可用”，告别繁琐手工填表
 */
export function analyzeStandardDocument(text, originalName) {
  const baseName = originalName.replace(/\.[^.]+$/, '').trim();
  const cleanText = text.replace(/\r\n/g, '\n');

  // 1. 识别标准号
  const codeMatch = cleanText.match(
    /\b((?:GB\/T|GB|NY\/T|QB\/T|DB\d+\/T?|Q\/[A-Z0-9\u4e00-\u9fa5]+|ISO|CUST-[A-Z]+)\s*[A-Z0-9.\-]{2,20})/i
  );
  const code = codeMatch ? codeMatch[1].replace(/\s+/g, ' ').trim() : `CUSTOM-${Date.now().toString().slice(-4)}`;

  // 2. 自动判别标准层级
  let tier = 'custom';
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

  // 3. 自动提取常见乳品/食品指标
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

  const extractedMetrics = [];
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

  // 4. 自动估算初始成本画像（如文档提到高蛋白或严苛抽检则相应抬高参数，供测算沙盘直接联动）
  let rawMaterialDeltaPerTon = 0;
  let samplesPerBatch = 6;
  let extraLabFeePerBatch = 500;
  let packagingMultiplier = 1.04;
  let coldChainExtraPerTon = 75;

  const proteinNumMatch = cleanText.match(/蛋白质[^0-9]{0,15}(\d+(?:\.\d+)?)/);
  if (proteinNumMatch) {
    const pVal = parseFloat(proteinNumMatch[1]);
    if (pVal >= 3.5 && pVal <= 6.0) {
      rawMaterialDeltaPerTon = Math.round((pVal - 3.2) * 1150);
    } else if (pVal > 0 && pVal < 3.0) {
      rawMaterialDeltaPerTon = -150;
    }
  }
  if (/逐批|PCR|快检|n=10|10\s*样/i.test(cleanText)) {
    samplesPerBatch = 10;
    extraLabFeePerBatch = 1450;
  }
  if (/ESL|高阻隔|2[~～\-]4\s*℃|IoT/i.test(cleanText)) {
    packagingMultiplier = 1.2;
    coldChainExtraPerTon = 175;
  }

  // 版本识别
  const yearMatch = code.match(/(20\d{2})/) || cleanText.slice(0, 500).match(/(20\d{2})\s*版/);
  const version = yearMatch ? `${yearMatch[1]} 版` : '自动导入版';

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
    fileName: originalName,
    uploadedAt: new Date().toISOString(),
    charCount: cleanText.length,
    extractedMetrics,
    costProfile: {
      rawMaterialDeltaPerTon,
      rawMaterialNote:
        extractedMetrics.length > 0
          ? `基于文档自动抽取的 ${extractedMetrics.length} 项条款指标生成的初始成本参数，可在测算沙盘实时微调`
          : '已入库并可用于 AI 原文解读与条款问答，可在测算沙盘调整对比参数',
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
