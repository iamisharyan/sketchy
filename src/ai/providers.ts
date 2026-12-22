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

    case 'pollinations': {
      const key = settings.pollinationsKey.trim();
      const endpoint = key
        ? 'https://gen.pollinations.ai/v1/chat/completions'
        : 'https://text.pollinations.ai/openai';
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (key) headers.Authorization = `Bearer ${key}`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: settings.pollinationsModel || 'openai',
          temperature: 0.3,
          messages: [
            { role: 'system', content: req.systemPrompt },
            { role: 'user', content: req.userPrompt },
          ],
        }),
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Pollinations API error (${res.status}): ${errText.slice(0, 200)}`);
      }
      const data = (await res.json()) as {
        choices?: { message?: { content?: string } }[];
      };
      return data.choices?.[0]?.message?.content ?? '';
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

export interface GeneratedAIImage {
  dataUrl: string;
  mimeType: string;
}

/**
 * Generates an image using the configured AI provider (Gemini native image gen / Imagen or OpenAI).
 */
export async function generateAIImage(
  settings: AIProviderSettings,
  prompt: string,
): Promise<GeneratedAIImage> {
  const cleanPrompt = prompt.trim();
  if (!cleanPrompt) {
    throw new Error('Please describe the image you want to generate.');
  }

  if (settings.provider === 'gemini') {
    const key = settings.geminiKey.trim();
    if (!key) {
      throw new Error('Please configure your Gemini API key in AI Settings.');
    }

    const imageModels = ['gemini-2.5-flash-image', 'gemini-2.0-flash-exp-image-generation'];
    let lastErr = '';

    for (const model of imageModels) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: cleanPrompt }] }],
          generationConfig: { responseModalities: ['IMAGE', 'TEXT'] },
        }),
      });
      if (!res.ok) {
        lastErr = `Gemini image API (${model}, ${res.status}): ${(await res.text()).slice(0, 180)}`;
        continue;
      }
      const data = (await res.json()) as {
        candidates?: {
          content?: {
            parts?: { inlineData?: { mimeType?: string; data?: string } }[];
          };
        }[];
      };
      const parts = data.candidates?.[0]?.content?.parts ?? [];
      const imgPart = parts.find((p) => Boolean(p.inlineData?.data));
      if (imgPart?.inlineData?.data) {
        const mimeType = imgPart.inlineData.mimeType || 'image/png';
        return {
          mimeType,
          dataUrl: `data:${mimeType};base64,${imgPart.inlineData.data}`,
        };
      }
    }

    // Fallback to Imagen 3 predict endpoint if Gemini flash image models aren't enabled
    const imagenUrl = `https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-002:predict?key=${encodeURIComponent(key)}`;
    const imagenRes = await fetch(imagenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        instances: [{ prompt: cleanPrompt }],
        parameters: { sampleCount: 1 },
      }),
    });
    if (imagenRes.ok) {
      const imagenData = (await imagenRes.json()) as {
        predictions?: { bytesBase64Encoded?: string; mimeType?: string }[];
      };
      const pred = imagenData.predictions?.[0];
      if (pred?.bytesBase64Encoded) {
        const mimeType = pred.mimeType || 'image/png';
        return {
          mimeType,
          dataUrl: `data:${mimeType};base64,${pred.bytesBase64Encoded}`,
        };
      }
    } else {
      lastErr = `Gemini image API (${imagenRes.status}): ${(await imagenRes.text()).slice(0, 180)}`;
    }

    throw new Error(lastErr || 'Gemini returned no image for this prompt.');
  }

  if (settings.provider === 'openai') {
    const key = settings.openaiKey.trim();
    if (!key) {
      throw new Error('Please configure your OpenAI API key in AI Settings.');
    }
    const base = (settings.openaiBaseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
    const res = await fetch(`${base}/images/generations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: 'gpt-image-1',
        prompt: cleanPrompt,
        n: 1,
        size: '1024x1024',
      }),
    });
    if (!res.ok) {
      throw new Error(`OpenAI image API (${res.status}): ${(await res.text()).slice(0, 180)}`);
    }
    const data = (await res.json()) as {
      data?: { b64_json?: string; url?: string }[];
    };
    const first = data.data?.[0];
    if (first?.b64_json) {
      return {
        mimeType: 'image/png',
        dataUrl: `data:image/png;base64,${first.b64_json}`,
      };
    }
    if (first?.url) {
      return {
        mimeType: 'image/png',
        dataUrl: first.url,
      };
    }
    throw new Error('OpenAI returned no image for this prompt.');
  }

  if (settings.provider === 'pollinations') {
    const key = settings.pollinationsKey.trim();
    const imgModel = settings.pollinationsImageModel || 'flux';
    const encoded = encodeURIComponent(cleanPrompt);
    const url = key
      ? `https://gen.pollinations.ai/image/${encoded}?model=${encodeURIComponent(imgModel)}&width=1024&height=1024&nologo=true`
      : `https://image.pollinations.ai/prompt/${encoded}?model=${encodeURIComponent(imgModel)}&width=1024&height=1024&nologo=true`;
    const headers: Record<string, string> = {};
    if (key) headers.Authorization = `Bearer ${key}`;
    const res = await fetch(url, { headers });
    if (!res.ok) {
      throw new Error(`Pollinations image API (${res.status}): ${(await res.text()).slice(0, 180)}`);
    }
    const blob = await res.blob();
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error ?? new Error('Failed to read generated image'));
      reader.readAsDataURL(blob);
    });
    return {
      mimeType: blob.type || 'image/png',
      dataUrl,
    };
  }

  throw new Error('Image generation requires Gemini, Pollinations, or OpenAI selected in AI Settings.');
}
