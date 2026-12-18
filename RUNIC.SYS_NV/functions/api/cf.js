// RUNIC.SYS — Cloudflare Pages Function: CurseForge API v1 Proxy
// Помести этот файл по пути: functions/api/cf.js
// В настройках Cloudflare Pages (Settings -> Environment variables) добавь переменную: CF_API_KEY

const CF_API_BASE = 'https://api.curseforge.com/v1';
const ALLOWED_PREFIXES = ['/mods/search', '/mods/', '/categories'];

export async function onRequest(context) {
  const { request, env } = context;

  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Content-Type': 'application/json; charset=utf-8'
  };

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers });
  }

  const apiKey = env.CF_API_KEY;
  if (!apiKey) {
    return new Response(
      JSON.stringify({
        error: 'CF_API_KEY_MISSING',
        message: 'Добавь переменную окружения CF_API_KEY в настройках проекта Cloudflare Pages.'
      }),
      { status: 500, headers }
    );
  }

  const url = new URL(request.url);
  const endpoint = String(url.searchParams.get('endpoint') || '/mods/search');

  const isAllowed = ALLOWED_PREFIXES.some((prefix) => endpoint.startsWith(prefix)) && !endpoint.includes('..');
  if (!isAllowed) {
    return new Response(
      JSON.stringify({ error: 'INVALID_ENDPOINT' }),
      { status: 400, headers }
    );
  }

  const forwardParams = new URLSearchParams();
  url.searchParams.forEach((val, key) => {
    if (key !== 'endpoint' && val !== '') {
      forwardParams.append(key, val);
    }
  });

  const queryString = forwardParams.toString();
  const targetUrl = `${CF_API_BASE}${endpoint}${queryString ? `?${queryString}` : ''}`;

  try {
    const response = await fetch(targetUrl, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'x-api-key': apiKey
      }
    });

    const bodyText = await response.text();
    return new Response(bodyText, {
      status: response.status,
      headers
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: 'UPSTREAM_FETCH_FAILED',
        message: err.message || 'Ошибка соединения с CurseForge API'
      }),
      { status: 502, headers }
    );
  }
}
