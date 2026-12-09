function maskKey(key) {
  if (!key) return '';
  if (key.length <= 8) return '****';
  return `${key.slice(0, 4)}••••${key.slice(-4)}`;
}

export default async function handler(req, res) {
  const apiKey = process.env.LLM_API_KEY || '';
  const baseUrl = process.env.LLM_BASE_URL || 'https://api.deepseek.com/v1';
  const model = process.env.LLM_MODEL || 'deepseek-chat';
  const provider = process.env.LLM_PROVIDER || 'vercel_env';

  if (req.method === 'GET') {
    return res.status(200).json({
      configured: Boolean(apiKey),
      provider,
      baseUrl,
      model,
      apiKeyMasked: maskKey(apiKey),
      port: 0,
    });
  }

  // 云端 Serverless 环境为只读文件系统，返回 200 并交由前端本地持久化生效
  if (req.method === 'POST') {
    const body = req.body || {};
    const effectiveKey = body.clearKey ? '' : body.apiKey || apiKey;
    return res.status(200).json({
      ok: true,
      configured: Boolean(effectiveKey),
      provider: 'browser_local',
      baseUrl: body.baseUrl || baseUrl,
      model: body.model || model,
      apiKeyMasked: maskKey(effectiveKey),
      port: 0,
    });
  }

  return res.status(405).json({ error: 'Method Not Allowed' });
}
