import express from 'express';
import cors from 'cors';
import multer from 'multer';
import dotenv from 'dotenv';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { SCENARIOS, getScenarioById } from '../shared/scenarios.mjs';
import { compareStandardCosts } from '../shared/costEngine.mjs';
import { extractDocumentText, analyzeStandardDocument } from './documentParser.mjs';
import { runDecisionAgent } from './agentEngine.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const ENV_PATH = path.join(ROOT_DIR, '.env');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const CUSTOM_DB_PATH = path.join(DATA_DIR, 'custom-standards.json');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

dotenv.config({ path: ENV_PATH });

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// 运行时模型配置（支持从 .env 加载，也可通过界面动态更新并持久化到 .env）
let llmConfig = {
  provider: process.env.LLM_PROVIDER || 'openai_compatible',
  baseUrl: process.env.LLM_BASE_URL || 'https://api.deepseek.com/v1',
  model: process.env.LLM_MODEL || 'deepseek-chat',
  apiKey: process.env.LLM_API_KEY || '',
};

const PORT = Number(process.env.PORT) || 8890;

function maskKey(key) {
  if (!key) return '';
  if (key.length <= 8) return '****';
  return `${key.slice(0, 4)}••••${key.slice(-4)}`;
}

async function persistEnvFile(cfg) {
  const lines = [
    '# 智标决策工作台 - AI 模型配置文件',
    `LLM_PROVIDER=${cfg.provider || 'openai_compatible'}`,
    `LLM_BASE_URL=${cfg.baseUrl || ''}`,
    `LLM_MODEL=${cfg.model || ''}`,
    `LLM_API_KEY=${cfg.apiKey || ''}`,
    `PORT=${PORT}`,
    '',
  ];
  await fsp.writeFile(ENV_PATH, lines.join('\n'), 'utf8');
}

async function readCustomStandards() {
  try {
    const raw = await fsp.readFile(CUSTOM_DB_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeCustomStandards(list) {
  await fsp.writeFile(CUSTOM_DB_PATH, JSON.stringify(list, null, 2), 'utf8');
}

const upload = multer({
  dest: UPLOAD_DIR,
  limits: { fileSize: 15 * 1024 * 1024 },
});

const app = express();
app.use(cors());
app.use(express.json({ limit: '4mb' }));

// 健康检查
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    app: 'smart-standard-workbench',
    version: '2.0.0',
    port: PORT,
    llmConfigured: Boolean(llmConfig.apiKey),
    model: llmConfig.model,
  });
});

// 获取全部预置实战场景
app.get('/api/scenarios', (_req, res) => {
  res.json({ scenarios: SCENARIOS });
});

// 获取用户上传的自定义标准文档
app.get('/api/standards/custom', async (_req, res) => {
  const list = await readCustomStandards();
  res.json({ standards: list });
});

// 拖拽上传真实标准文档（自动解析、自动抽取指标、免繁琐确认直接可用）
app.post('/api/standards/upload', upload.single('file'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: '未检测到上传文件' });
  }
  try {
    // 处理 multer 在 Windows 下中文文件名可能出现 latin1 编码的问题
    let originalName = req.file.originalname;
    try {
      const decoded = Buffer.from(originalName, 'latin1').toString('utf8');
      if (/[\u4e00-\u9fa5]/.test(decoded)) {
        originalName = decoded;
      }
    } catch {
      // 保留原名
    }

    const { text, format, pages } = await extractDocumentText(req.file.path, originalName);
    if (!text || text.length < 10) {
      return res.status(422).json({
        error: '未能从文件中提取到有效文字（如果是纯扫描图片型 PDF，请先转为可复制文字的 PDF 或 DOCX）',
      });
    }

    const doc = analyzeStandardDocument(text, originalName);
    doc.format = format;
    doc.pages = pages;

    const list = await readCustomStandards();
    list.unshift(doc);
    await writeCustomStandards(list);

    res.json({ standard: doc });
  } catch (err) {
    res.status(500).json({ error: err.message || '文档解析失败' });
  }
});

// 删除自定义上传的标准文档
app.delete('/api/standards/custom/:id', async (req, res) => {
  const { id } = req.params;
  const list = await readCustomStandards();
  const next = list.filter((item) => item.id !== id);
  await writeCustomStandards(next);
  res.json({ ok: true, count: next.length });
});

// 确定性成本差异测算接口
app.post('/api/cost/compare', async (req, res) => {
  const { scenarioId, baselineId, targetId, params } = req.body || {};
  const scenario = getScenarioById(scenarioId);
  const customList = await readCustomStandards();
  const allStandards = [...scenario.standards, ...customList];

  const baselineStd =
    allStandards.find((s) => s.id === baselineId) ||
    scenario.standards.find((s) => s.id === scenario.defaultBaselineId) ||
    scenario.standards[0];
  const targetStd =
    allStandards.find((s) => s.id === targetId) ||
    scenario.standards.find((s) => s.id === scenario.defaultTargetId) ||
    scenario.standards[scenario.standards.length - 1];

  const mergedParams = { ...scenario.defaultParams, ...(params || {}) };
  const comparison = compareStandardCosts(baselineStd, targetStd, mergedParams);

  res.json({ comparison, baselineStd, targetStd });
});

// AI 决策智能体对话接口
app.post('/api/agent/chat', async (req, res) => {
  try {
    const { scenarioId, baselineId, targetId, clauseSelections, params, history, question } =
      req.body || {};
    if (!question || !String(question).trim()) {
      return res.status(400).json({ error: '请输入您想分析的问题' });
    }

    const scenario = getScenarioById(scenarioId);
    const customList = await readCustomStandards();
    const allStandards = [...scenario.standards, ...customList];

    const baselineStd =
      allStandards.find((s) => s.id === baselineId) ||
      scenario.standards.find((s) => s.id === scenario.defaultBaselineId) ||
      scenario.standards[0];
    const targetStd =
      allStandards.find((s) => s.id === targetId) ||
      scenario.standards.find((s) => s.id === scenario.defaultTargetId) ||
      scenario.standards[scenario.standards.length - 1];

    const mergedParams = { ...scenario.defaultParams, ...(params || {}) };

    const result = await runDecisionAgent({
      scenario,
      allStandards,
      baselineStd,
      targetStd,
      clauseSelections,
      params: mergedParams,
      uploadedDocs: customList,
      history: Array.isArray(history) ? history : [],
      question: String(question).trim(),
      llmConfig,
    });

    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message || '智能体分析失败' });
  }
});

// 模型 API 配置查询（密钥脱敏）
app.get('/api/config/model', (_req, res) => {
  res.json({
    configured: Boolean(llmConfig.apiKey),
    provider: llmConfig.provider,
    baseUrl: llmConfig.baseUrl,
    model: llmConfig.model,
    apiKeyMasked: maskKey(llmConfig.apiKey),
    port: PORT,
  });
});

// 更新并持久化模型 API 配置
app.post('/api/config/model', async (req, res) => {
  const { provider, baseUrl, model, apiKey, clearKey } = req.body || {};
  llmConfig = {
    provider: (provider || llmConfig.provider || 'openai_compatible').trim(),
    baseUrl: (baseUrl ?? llmConfig.baseUrl ?? '').trim(),
    model: (model ?? llmConfig.model ?? '').trim(),
    apiKey: clearKey
      ? ''
      : apiKey !== undefined && String(apiKey).trim() !== ''
        ? String(apiKey).trim()
        : llmConfig.apiKey,
  };

  try {
    await persistEnvFile(llmConfig);
  } catch (err) {
    return res.status(500).json({ error: `写入配置文件失败：${err.message}` });
  }

  res.json({
    ok: true,
    configured: Boolean(llmConfig.apiKey),
    provider: llmConfig.provider,
    baseUrl: llmConfig.baseUrl,
    model: llmConfig.model,
    apiKeyMasked: maskKey(llmConfig.apiKey),
    port: PORT,
  });
});

// 一键测试模型连通性
app.post('/api/config/model/test', async (req, res) => {
  const testBaseUrl = (req.body?.baseUrl || llmConfig.baseUrl || '').trim().replace(/\/+$/, '');
  const testModel = (req.body?.model || llmConfig.model || '').trim();
  const testKey =
    req.body?.apiKey && String(req.body.apiKey).trim()
      ? String(req.body.apiKey).trim()
      : llmConfig.apiKey;

  if (!testBaseUrl || !testModel || !testKey) {
    return res.status(400).json({ ok: false, error: '请先填写完整的接口地址、模型名称与 API Key' });
  }

  const endpoint = testBaseUrl.endsWith('/chat/completions')
    ? testBaseUrl
    : `${testBaseUrl}/chat/completions`;
  const startedAt = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  try {
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${testKey}`,
      },
      body: JSON.stringify({
        model: testModel,
        messages: [{ role: 'user', content: '请只回复：连接正常' }],
        max_tokens: 256,
      }),
      signal: controller.signal,
    });
    const elapsedMs = Date.now() - startedAt;
    if (!resp.ok) {
      const body = await resp.text();
      return res.status(400).json({
        ok: false,
        elapsedMs,
        error: `接口返回 HTTP ${resp.status}：${body.slice(0, 180)}`,
      });
    }
    const data = await resp.json();
    const msg = data?.choices?.[0]?.message || {};
    const reply = String(msg.content || '').trim() || '连接成功';
    res.json({ ok: true, elapsedMs, reply, model: testModel });
  } catch (err) {
    res.status(500).json({ ok: false, error: `请求异常：${err.message}` });
  } finally {
    clearTimeout(timer);
  }
});

// 生产环境托管构建后的前端静态页面
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, '127.0.0.1', () => {
  console.log(`[智标决策工作台] 服务已启动：http://127.0.0.1:${PORT}`);
});
