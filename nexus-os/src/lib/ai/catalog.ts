// Catálogo de proveedores. Los modelos se consultan en vivo con la clave del usuario; no se inventan nombres ni precios.
export type ProviderKind = "anthropic" | "openai" | "gemini" | "deepseek" | "openrouter" | "ollama" | "compatible";
export const PROVIDERS: Record<ProviderKind, { label: string; baseUrl: string; key: "requerida" | "opcional" | "no"; model: string; embed?: string; note: string; keysUrl?: string; free?: boolean }> = {
  anthropic: { label: "Claude (Anthropic)", baseUrl: "https://api.anthropic.com", key: "requerida", model: "claude-opus-5-6", note: "API de pago por uso. Visión, herramientas y documentos.", keysUrl: "https://platform.claude.com/settings/keys" },
  openai: { label: "OpenAI", baseUrl: "https://api.openai.com/v1", key: "requerida", model: "", embed: "text-embedding-3-small", note: "API de pago por uso.", keysUrl: "https://platform.openai.com/api-keys" },
  gemini: { label: "Gemini (Google)", baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai", key: "requerida", model: "", embed: "gemini-embedding-001", note: "Suele ofrecer un nivel gratuito con límites; verifica las condiciones vigentes.", keysUrl: "https://aistudio.google.com/apikey" },
  deepseek: { label: "DeepSeek", baseUrl: "https://api.deepseek.com/v1", key: "requerida", model: "", note: "API de pago por uso.", keysUrl: "https://platform.deepseek.com/api_keys" },
  openrouter: { label: "OpenRouter", baseUrl: "https://openrouter.ai/api/v1", key: "requerida", model: "", note: "Un solo acceso a muchos modelos, algunos gratuitos.", keysUrl: "https://openrouter.ai/keys" },
  ollama: { label: "Ollama (local)", baseUrl: "http://127.0.0.1:11434/v1", key: "no", model: "", embed: "nomic-embed-text", note: "Gratis y privado: corre en tu computadora. NEXUS debe ejecutarse en la misma red.", free: true },
  compatible: { label: "Compatible con OpenAI", baseUrl: "", key: "opcional", model: "", note: "LM Studio, vLLM, Groq, Together u otro servicio con la misma API." },
};
// USD por millón de tokens. Sólo se precargan los de Claude (referencia dic. 2026); el resto los define el usuario.
export const KNOWN_PRICES: Record<string, [number, number]> = {
  "claude-opus-5-6": [4, 20], "claude-opus-5-5": [4, 20], "claude-sonnet-5-6": [2, 10], "claude-sonnet-5-5": [2, 10], "claude-haiku-5-5": [0.1, 0.5], "claude-fable-5-2": [8, 40],
};
