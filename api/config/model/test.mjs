export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const testBaseUrl = (req.body?.baseUrl || process.env.LLM_BASE_URL || 'https://api.deepseek.com/v1')
    .trim()
    .replace(/\/+$/, '');
  const testModel = (req.body?.model || process.env.LLM_MODEL || 'deepseek-chat').trim();
  const testKey =
    req.body?.apiKey && String(req.body.apiKey).trim()
      ? String(req.body.apiKey).trim()
      : process.env.LLM_API_KEY || '';

  if (!testBaseUrl || !testModel || !testKey) {
    return res.status(400).json({ ok: false, error: '请先填写完整的接口地址、模型名称与 API Key' });
  }

  const endpoint = testBaseUrl.endsWith('/chat/completions')
    ? testBaseUrl
    : `${testBaseUrl}/chat/completions`;
  const startedAt = Date.now();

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
    return res.status(200).json({ ok: true, elapsedMs, reply, model: testModel });
  } catch (err) {
    return res.status(500).json({ ok: false, error: `请求异常：${err.message}` });
  }
}
