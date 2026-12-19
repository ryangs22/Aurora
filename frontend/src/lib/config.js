// Configuração central do frontend AURORA.
// A URL da API vem de VITE_API_BASE_URL (definida no frontend/.env local e no painel da Vercel).
// Atenção: variáveis VITE_ são embutidas no build. Ao mudar o valor na Vercel, faça um novo deploy.

const rawUrl = import.meta.env.VITE_API_BASE_URL;

// Só usa localhost em desenvolvimento. Em produção, sem variável, a URL fica vazia
// (o erro fica evidente, em vez de o site tentar falar com o computador do visitante).
const fallback = import.meta.env.DEV ? 'http://127.0.0.1:8000' : '';

export const API_URL = (rawUrl || fallback).trim().replace(/\/+$/, '');

if (!API_URL) {
  console.error('VITE_API_BASE_URL não está definida neste build.');
}

// O backend gratuito do Render pode levar cerca de 1 minuto para acordar.
export const REQUEST_TIMEOUT_MS = 60000;

export async function fetchWithTimeout(url, options = {}, timeoutMs = REQUEST_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

// "Cutuca" o backend assim que o site abre, para ele acordar enquanto o usuário digita.
export function wakeUpServer() {
  if (!API_URL) return;
  fetch(`${API_URL}/`, { mode: 'no-cors' }).catch(() => {});
}