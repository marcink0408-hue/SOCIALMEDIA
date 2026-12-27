export interface OpenRouterScenario {
  hook: string;
  scenes: Array<{ text: string; visual: string; valueKeys: string[] }>;
  cta: string;
  title: string;
  description: string;
  hashtags: string[];
}

export class OpenRouterError extends Error {
  constructor(message: string, public readonly status?: number) {
    super(message);
    this.name = 'OpenRouterError';
  }
}

export async function generateScenario(apiKey: string, model: string, prompt: string): Promise<OpenRouterScenario> {
  if (!apiKey) {
    throw new OpenRouterError('Brak klucza OPENROUTER_API_KEY.', 401);
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 120000);
  try {
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        'HTTP-Referer': 'https://github.com/marcink0408-hue/SOCIALMEDIA',
        'X-Title': 'Nie Przepłacaj video engine'
      },
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.4,
        response_format: { type: 'json_object' }
      }),
      signal: controller.signal
    });
    clearTimeout(timeout);
    if (!res.ok) {
      let body = '';
      try { body = await res.text(); } catch { /* ok */ }
      throw new OpenRouterError(`Błąd API OpenRouter (${res.status}): ${body.slice(0, 500)}`, res.status);
    }
    const json = await res.json();
    const content = json?.choices?.[0]?.message?.content;
    if (!content) {
      throw new OpenRouterError('OpenRouter zwrócił pustą odpowiedź.', res.status);
    }
    let parsed: any;
    try {
      parsed = JSON.parse(content);
    } catch {
      throw new OpenRouterError('OpenRouter nie zwrócił poprawnego JSON.', res.status);
    }
    return parseScenario(parsed);
  } catch (err) {
    clearTimeout(timeout);
    if (err instanceof OpenRouterError) throw err;
    if (err instanceof Error && err.name === 'AbortError') {
      throw new OpenRouterError('Przekroczono limit czasu połączenia z OpenRouter.');
    }
    throw new OpenRouterError(err instanceof Error ? err.message : String(err));
  }
}

function parseScenario(json: any): OpenRouterScenario {
  const required = ['hook', 'scenes', 'cta', 'title', 'description', 'hashtags'];
  for (const k of required) {
    if (!(k in json)) {
      throw new OpenRouterError(`Odpowiedź OpenRouter nie zawiera pola "${k}".`);
    }
  }
  if (!Array.isArray(json.scenes) || json.scenes.length === 0) {
    throw new OpenRouterError('Pole "scenes" musi być niepustą tablicą.');
  }
  for (const s of json.scenes) {
    if (typeof s.text !== 'string' || typeof s.visual !== 'string' || !Array.isArray(s.valueKeys)) {
      throw new OpenRouterError('Każda scena musi mieć pola text, visual i valueKeys (tablica).');
    }
  }
  return {
    hook: String(json.hook),
    scenes: json.scenes.map((s: any) => ({
      text: String(s.text),
      visual: String(s.visual),
      valueKeys: s.valueKeys.map((k: string) => String(k))
    })),
    cta: String(json.cta),
    title: String(json.title),
    description: String(json.description),
    hashtags: Array.isArray(json.hashtags) ? json.hashtags.map((h: any) => String(h)) : []
  };
}
