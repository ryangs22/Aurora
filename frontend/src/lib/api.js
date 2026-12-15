export const API_URL = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000')
  .trim()
  .replace(/\/+$/, '');

/**
 * fetch com tempo limite e nova tentativa automática em falhas de rede/timeout.
 * As rotas usadas são idempotentes (POST é upsert; DELETE trata 404 como sucesso),
 * então repetir a requisição é seguro.
 */
export async function apiFetch(url, options = {}, { timeoutMs = 30000, retries = 1 } = {}) {
  for (let attempt = 0; ; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { ...options, signal: controller.signal });
    } catch (error) {
      if (attempt >= retries) throw error;
      await new Promise(resolve => setTimeout(resolve, 1500));
    } finally {
      clearTimeout(timer);
    }
  }
}