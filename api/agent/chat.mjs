import { getScenarioById } from '../../shared/scenarios.mjs';
import { runDecisionAgent } from '../../server/agentEngine.mjs';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const {
      scenarioId,
      baselineId,
      targetId,
      clauseSelections,
      params,
      history,
      question,
      uploadedDocs,
      clientLlm,
    } = req.body || {};

    if (!question || !String(question).trim()) {
      return res.status(400).json({ error: '请输入您想分析的问题' });
    }

    const scenario = getScenarioById(scenarioId);
    const customList = Array.isArray(uploadedDocs) ? uploadedDocs : [];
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

    // 若用户本人在界面手动输入了临时 API Key，允许覆盖测试；未输入时默认安全走 Vercel 服务端环境变量
    const serverKey = process.env.LLM_API_KEY || '';
    const llmConfig =
      clientLlm && clientLlm.apiKey
        ? {
            provider: 'browser_custom',
            baseUrl: clientLlm.baseUrl || 'https://api.deepseek.com/v1',
            model: clientLlm.model || 'deepseek-flash',
            apiKey: clientLlm.apiKey,
          }
        : serverKey
          ? {
              provider: process.env.LLM_PROVIDER || 'openai_compatible',
              baseUrl: process.env.LLM_BASE_URL || 'https://api.deepseek.com/v1',
              model: process.env.LLM_MODEL || 'deepseek-flash',
              apiKey: serverKey,
            }
          : null;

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

    return res.status(200).json(result);
  } catch (err) {
    return res.status(500).json({ error: err.message || '智能体分析失败' });
  }
}
