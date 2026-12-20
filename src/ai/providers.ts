import type { AIProviderSettings } from '@/types/ai';

export interface AICompletionRequest {
  systemPrompt: string;
  userPrompt: string;
}

export async function callAIProvider(
  settings: AIProviderSettings,
  req: AICompletionRequest,
): Promise<string> {
  switch (settings.provider) {
    case 'gemini': {
      if (!settings.geminiKey.trim()) {
        throw new Error('Please configure your Gemini API key in AI Settings.');
      }
      const model = settings.geminiModel || 'gemini-2.5-flash';
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(settings.geminiKey.trim())}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: req.systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: req.userPrompt }] }],
          generationConfig: { temperature: 0.3 },
        }),
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 200)}`);
      }
      const data = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      return data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    }

    case 'openai': {
      if (!settings.openaiKey.trim()) {
        throw new Error('Please configure your OpenAI API key in AI Settings.');
      }
      const base = (settings.openaiBaseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
      const res = await fetch(`${base}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${settings.openaiKey.trim()}`,
        },
        body: JSON.stringify({
          model: settings.openaiModel || 'gpt-4o-mini',
          temperature: 0.3,
          messages: [
            { role: 'system', content: req.systemPrompt },
            { role: 'user', content: req.userPrompt },
          ],
        }),
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`OpenAI API error (${res.status}): ${errText.slice(0, 200)}`);
      }
      const data = (await res.json()) as {
        choices?: { message?: { content?: string } }[];
      };
      return data.choices?.[0]?.message?.content ?? '';
    }

    case 'anthropic': {
      if (!settings.anthropicKey.trim()) {
        throw new Error('Please configure your Anthropic API key in AI Settings.');
      }
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': settings.anthropicKey.trim(),
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
        },
        body: JSON.stringify({
          model: settings.anthropicModel || 'claude-3-5-sonnet-latest',
          max_tokens: 2048,
          system: req.systemPrompt,
          messages: [{ role: 'user', content: req.userPrompt }],
        }),
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Anthropic API error (${res.status}): ${errText.slice(0, 200)}`);
      }
      const data = (await res.json()) as {
        content?: { type: string; text?: string }[];
      };
      return data.content?.find((c) => c.type === 'text')?.text ?? '';
    }

    case 'ollama': {
      const base = (settings.ollamaUrl || 'http://localhost:11434').replace(/\/+$/, '');
      const res = await fetch(`${base}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: settings.ollamaModel || 'llama3.1',
          stream: false,
          messages: [
            { role: 'system', content: req.systemPrompt },
            { role: 'user', content: req.userPrompt },
          ],
        }),
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Ollama API error (${res.status}): ${errText.slice(0, 200)}`);
      }
      const data = (await res.json()) as { message?: { content?: string } };
      return data.message?.content ?? '';
    }
  }
}

export async function testAIProviderConnection(settings: AIProviderSettings): Promise<string> {
  const reply = await callAIProvider(settings, {
    systemPrompt: 'Respond with exactly "OK" to confirm connectivity.',
    userPrompt: 'Ping',
  });
  return reply.trim() || 'Connected';
}
