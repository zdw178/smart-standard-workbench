import React, { useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, Loader2, PlugZap, ShieldCheck, X } from 'lucide-react';
import type { ModelConfigStatus } from '../types/domain';
import { saveModelConfig, testModelConnection } from '../lib/api';

interface ModelSettingsModalProps {
  open: boolean;
  onClose: () => void;
  config: ModelConfigStatus | null;
  onSaved: (next: ModelConfigStatus) => void;
}

const PRESETS = [
  {
    name: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat',
  },
  {
    name: '通义千问 (DashScope)',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    model: 'qwen-plus',
  },
  {
    name: '硅基流动 (SiliconFlow)',
    baseUrl: 'https://api.siliconflow.cn/v1',
    model: 'deepseek-ai/DeepSeek-V3',
  },
  {
    name: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
  },
  {
    name: '本地 Ollama',
    baseUrl: 'http://127.0.0.1:11434/v1',
    model: 'qwen2.5:14b',
  },
];

export const ModelSettingsModal: React.FC<ModelSettingsModalProps> = ({
  open,
  onClose,
  config,
  onSaved,
}) => {
  const [baseUrl, setBaseUrl] = useState(config?.baseUrl || 'https://api.deepseek.com/v1');
  const [model, setModel] = useState(config?.model || 'deepseek-chat');
  const [apiKey, setApiKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (open && config) {
      setBaseUrl(config.baseUrl || 'https://api.deepseek.com/v1');
      setModel(config.model || 'deepseek-chat');
      setApiKey('');
      setFeedback(null);
    }
  }, [open, config]);

  if (!open) return null;

  const handleTest = async () => {
    setTesting(true);
    setFeedback(null);
    try {
      const res = await testModelConnection({ baseUrl, model, apiKey: apiKey || undefined });
      setFeedback({
        type: 'ok',
        text: `连接成功！模型「${res.model}」响应正常（耗时 ${res.elapsedMs}ms）`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : '连接测试失败',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      const next = await saveModelConfig({
        baseUrl,
        model,
        apiKey: apiKey.trim() || undefined,
      });
      onSaved(next);
      setFeedback({ type: 'ok', text: '配置已持久化写入本机 .env，重启后自动保留。' });
      setTimeout(() => onClose(), 650);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : '保存失败',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleClearKey = async () => {
    setSaving(true);
    try {
      const next = await saveModelConfig({ baseUrl, model, clearKey: true });
      onSaved(next);
      setApiKey('');
      setFeedback({ type: 'ok', text: '已清除 API Key，当前切回「本地智能决策演示引擎」。' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-elevated">
        <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sand-100 text-coast-700">
              <KeyRound className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-coast-800">AI 模型 API 配置</h2>
              <p className="text-xs text-slate-500">
                支持任意 OpenAI 兼容协议；本机模式写入 <code className="font-mono">.env</code>，在线演示模式保存在当前浏览器
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-6">
          {/* 快捷服务商预设 */}
          <div>
            <div className="mb-2 text-xs font-semibold text-slate-600">快捷填入常见服务商</div>
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => {
                    setBaseUrl(p.baseUrl);
                    setModel(p.model);
                  }}
                  className="rounded-lg border border-ivory-300 bg-ivory-50 px-2.5 py-1 text-xs font-medium text-coast-800 hover:border-coast-500 hover:bg-sand-50 hover:text-coast-900"
                >
                  {p.name}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <label className="block">
              <span className="text-xs font-semibold text-slate-700">API Base URL（接口地址）</span>
              <input
                type="text"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder="https://api.deepseek.com/v1"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-mono text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
              />
            </label>

            <label className="block">
              <span className="text-xs font-semibold text-slate-700">模型名称（Model ID）</span>
              <input
                type="text"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="例如：deepseek-chat / qwen-plus"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-mono text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
              />
            </label>

            <label className="block">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">API Key</span>
                {config?.configured && (
                  <span className="text-[11px] font-medium text-emerald-600">
                    已配置：{config.apiKeyMasked}（留空则保留现有密钥）
                  </span>
                )}
              </div>
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={config?.configured ? '如需更换请输入新的 API Key' : '粘贴你的 sk-... 密钥'}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-mono text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
              />
            </label>
          </div>

          <div className="flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-500">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>
              汇报双保险机制：配置有效 API Key 后自动调用在线模型；如未填写或汇报现场网络波动，系统自动无缝启用「本地智能决策推理引擎」，保证演示零中断。
            </span>
          </div>

          {feedback && (
            <div
              className={`flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs ${
                feedback.type === 'ok'
                  ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border border-rose-200 bg-rose-50 text-rose-700'
              }`}
            >
              {feedback.type === 'ok' && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />}
              <span>{feedback.text}</span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-6 py-3.5 rounded-b-2xl">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleTest}
              disabled={testing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
            >
              {testing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <PlugZap className="h-3.5 w-3.5 text-blue-600" />
              )}
              测试连通性
            </button>
            {config?.configured && (
              <button
                type="button"
                onClick={handleClearKey}
                className="rounded-xl px-2.5 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50"
              >
                清除密钥
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              取消
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-coast-700 px-4 py-2 text-xs font-semibold text-ivory-50 shadow-sm hover:bg-coast-800 disabled:opacity-50"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              保存并生效
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
