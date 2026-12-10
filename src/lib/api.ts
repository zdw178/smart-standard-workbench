import type {
  AgentStep,
  ClauseSelectionMap,
  CostParams,
  ModelConfigStatus,
  ScenarioData,
  StandardDoc,
} from '../types/domain';
import {
  browserConfigToStatus,
  getPresetScenarios,
  loadBrowserCustomDocs,
  loadBrowserLlmConfig,
  parseStandardInBrowser,
  runAgentInBrowser,
  saveBrowserCustomDocs,
  saveBrowserLlmConfig,
} from './browserEngine';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const resp = await fetch(url, init);
  const contentType = resp.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error(`API_UNAVAILABLE_${resp.status}`);
  }
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data.error || `请求失败 (${resp.status})`);
  }
  return data as T;
}

/**
 * 预置场景直接内置在前端，确保在 GitHub + Vercel / Cloudflare Pages 上毫秒级首屏渲染、永不白屏
 */
export async function fetchScenarios(): Promise<ScenarioData[]> {
  return getPresetScenarios();
}

export async function fetchCustomStandards(): Promise<StandardDoc[]> {
  const localDocs = loadBrowserCustomDocs();
  try {
    const data = await requestJson<{ standards: StandardDoc[] }>('/api/standards/custom');
    const serverIds = new Set(data.standards.map((s) => s.id));
    return [...data.standards, ...localDocs.filter((d) => !serverIds.has(d.id))];
  } catch {
    return localDocs;
  }
}

export async function uploadStandardFile(file: File): Promise<StandardDoc> {
  // 优先尝试本地 Express 服务（支持 PDF），若部署在纯静态/无磁盘云端则无缝切到浏览器本地解析
  try {
    const fd = new FormData();
    fd.append('file', file);
    const data = await requestJson<{ standard: StandardDoc }>('/api/standards/upload', {
      method: 'POST',
      body: fd,
    });
    return data.standard;
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    // 如果后端明确返回业务校验错误（如扫描 PDF 无法提取），直接透传
    if (msg && !msg.startsWith('API_UNAVAILABLE_') && !msg.includes('Failed to fetch')) {
      throw err;
    }
    const doc = await parseStandardInBrowser(file);
    const existing = loadBrowserCustomDocs();
    saveBrowserCustomDocs([doc, ...existing]);
    return doc;
  }
}

export async function deleteCustomStandard(id: string): Promise<void> {
  const nextLocal = loadBrowserCustomDocs().filter((d) => d.id !== id);
  saveBrowserCustomDocs(nextLocal);
  try {
    await requestJson(`/api/standards/custom/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  } catch {
    // 云端纯静态模式忽略后端删除
  }
}

export async function askDecisionAgent(payload: {
  scenarioId: string;
  baselineId: string;
  targetId: string;
  clauseSelections?: ClauseSelectionMap;
  params: CostParams;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  question: string;
}): Promise<{
  reply: string;
  mode: 'live_llm' | 'smart_engine';
  modelName: string;
  steps: AgentStep[];
}> {
  const browserCfg = loadBrowserLlmConfig();
  const browserDocs = loadBrowserCustomDocs();

  try {
    return await requestJson('/api/agent/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...payload,
        uploadedDocs: browserDocs,
        clientLlm: browserCfg.apiKey ? browserCfg : undefined,
      }),
    });
  } catch {
    // 无 Serverless/Node 后端时（如 Cloudflare Pages 纯静态），全量走浏览器端推理引擎
    const scenarios = getPresetScenarios();
    const scenario = scenarios.find((s) => s.id === payload.scenarioId) || scenarios[0];
    const allStandards = [...scenario.standards, ...browserDocs];
    const baselineStd =
      allStandards.find((s) => s.id === payload.baselineId) || scenario.standards[0];
    const targetStd =
      allStandards.find((s) => s.id === payload.targetId) ||
      scenario.standards[scenario.standards.length - 1];

    return runAgentInBrowser({
      scenario,
      baselineStd,
      targetStd,
      params: payload.params,
      uploadedDocs: browserDocs,
      history: payload.history,
      question: payload.question,
    });
  }
}

export async function fetchModelConfig(): Promise<ModelConfigStatus> {
  const browserCfg = loadBrowserLlmConfig();
  try {
    const serverCfg = await requestJson<ModelConfigStatus>('/api/config/model');
    if (serverCfg.configured) return serverCfg;
    if (browserCfg.apiKey) return browserConfigToStatus(browserCfg);
    return serverCfg;
  } catch {
    return browserConfigToStatus(browserCfg);
  }
}

export async function saveModelConfig(payload: {
  provider?: string;
  baseUrl: string;
  model: string;
  apiKey?: string;
  clearKey?: boolean;
}): Promise<ModelConfigStatus> {
  // 同步保存一份到浏览器本地，云端只读环境也能无缝生效
  const prev = loadBrowserLlmConfig();
  const nextBrowser = {
    baseUrl: payload.baseUrl || prev.baseUrl,
    model: payload.model || prev.model,
    apiKey: payload.clearKey
      ? ''
      : payload.apiKey && payload.apiKey.trim()
        ? payload.apiKey.trim()
        : prev.apiKey,
  };
  saveBrowserLlmConfig(nextBrowser);

  try {
    const res = await requestJson<ModelConfigStatus>('/api/config/model', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return res;
  } catch {
    return browserConfigToStatus(nextBrowser);
  }
}

export async function testModelConnection(payload: {
  baseUrl: string;
  model: string;
  apiKey?: string;
}): Promise<{ ok: boolean; elapsedMs: number; reply: string; model: string }> {
  try {
    return await requestJson('/api/config/model/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg && !msg.startsWith('API_UNAVAILABLE_') && !msg.includes('Failed to fetch')) {
      throw err;
    }

    // 纯静态模式下直接由浏览器测试目标 API 连通性
    const browserCfg = loadBrowserLlmConfig();
    const key = payload.apiKey?.trim() || browserCfg.apiKey;
    const base = (payload.baseUrl || browserCfg.baseUrl).replace(/\/+$/, '');
    const model = payload.model || browserCfg.model;
    if (!key || !base || !model) {
      throw new Error('请先填写完整的接口地址、模型名称与 API Key');
    }
    const endpoint = base.endsWith('/chat/completions') ? base : `${base}/chat/completions`;
    const started = Date.now();
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', content: '请只回复：连接正常' }],
        max_tokens: 16,
      }),
    });
    const elapsedMs = Date.now() - started;
    if (!resp.ok) {
      const text = await resp.text();
      throw new Error(`HTTP ${resp.status}：${text.slice(0, 150)}`);
    }
    const data = await resp.json();
    return {
      ok: true,
      elapsedMs,
      reply: data?.choices?.[0]?.message?.content?.trim() || '连接正常',
      model,
    };
  }
}
