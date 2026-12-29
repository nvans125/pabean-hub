import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.join(__dirname, 'dist');
const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';
const KURS_URL = 'https://fiskal.kemenkeu.go.id/informasi-publik/kurs-pajak';
const KURS_CACHE_TTL_MS = 6 * 60 * 60 * 1000;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

let kursCache = null;

function parseIdNumber(raw) {
  const clean = String(raw || '')
    .replace(/Rp/gi, '')
    .replace(/[\s\u00A0]/g, '')
    .replace(/\./g, '')
    .replace(/,/g, '.');
  const num = Number(clean);
  return Number.isFinite(num) ? num : 0;
}

function stripTags(html) {
  return String(html || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseKemenkeuKursHtml(html) {
  const textAll = stripTags(html);
  const kmkMatch = textAll.match(/KMK\s+Nomor\s+([A-Za-z0-9/.-]+)/i);
  const periodMatch = textAll.match(
    /Tanggal\s+berlaku:\s*([0-9]{1,2}\s+[A-Za-z]+\s+[0-9]{4}\s*-\s*[0-9]{1,2}\s+[A-Za-z]+\s+[0-9]{4})/i
  );

  const kmkNumber = kmkMatch ? `KMK Nomor ${kmkMatch[1].trim()}` : '';
  const effectivePeriod = periodMatch ? periodMatch[1].trim() : '';

  const tbodyMatch = html.match(/<tbody[^>]*>([\s\S]*?)<\/tbody>/i);
  const tableHtml = tbodyMatch ? tbodyMatch[1] : html;
  const rows = tableHtml.match(/<tr[^>]*>[\s\S]*?<\/tr>/gi) || [];

  const allRates = [];
  const rateMap = { IDR: 1 };

  for (const row of rows) {
    const tds = row.match(/<td[^>]*>([\s\S]*?)<\/td>/gi) || [];
    if (tds.length < 3) continue;
    const nameRaw = stripTags(tds[1]);
    const valueRaw = stripTags(tds[2]);
    const changeRaw = tds.length >= 4 ? stripTags(tds[3]) : '0';

    const codeMatch = nameRaw.match(/\b([A-Z]{3})\b\s*$/);
    if (!codeMatch) continue;
    const code = codeMatch[1];
    const currencyName = nameRaw.replace(new RegExp(`\\s*${code}\\s*$`), '').trim() || code;
    const rateRaw = parseIdNumber(valueRaw);
    if (rateRaw <= 0) continue;

    // Kemenkeu publishes JPY per 100 Yen
    const unit = code === 'JPY' ? 100 : 1;
    const rateIdr = Number((rateRaw / unit).toFixed(4));
    const changeIdr = Number((parseIdNumber(changeRaw) / unit).toFixed(4));

    allRates.push({
      code,
      name: currencyName,
      rateRaw,
      unit,
      rateIdr,
      changeIdr,
    });
    rateMap[code] = rateIdr;
  }

  if (allRates.length === 0) {
    throw new Error('Tabel Kurs Pajak Kemenkeu tidak ditemukan.');
  }

  allRates.push({
    code: 'IDR',
    name: 'Rupiah Indonesia',
    rateRaw: 1,
    unit: 1,
    rateIdr: 1,
    changeIdr: 0,
  });

  return {
    ok: true,
    source: 'Kemenkeu (fiskal.kemenkeu.go.id)',
    kmkNumber,
    effectivePeriod,
    fetchedAt: new Date().toISOString(),
    rates: {
      USD: rateMap.USD || 18430,
      EUR: rateMap.EUR || 19742.31,
      CNY: rateMap.CNY || 2746.63,
      JPY: rateMap.JPY || 113.8784,
      SGD: rateMap.SGD || 14163.61,
      KRW: rateMap.KRW || 13.74,
      IDR: 1,
    },
    allRates,
  };
}

async function fetchLiveKursPajak(force = false) {
  const now = Date.now();
  if (!force && kursCache && now - kursCache.ts < KURS_CACHE_TTL_MS) {
    return { ...kursCache.data, cached: true };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(KURS_URL, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; PabeanHub/2.0; +https://fiskal.kemenkeu.go.id)',
        Accept: 'text/html,application/xhtml+xml',
      },
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} dari Kemenkeu`);
    }
    const html = await response.text();
    const parsed = parseKemenkeuKursHtml(html);
    kursCache = { ts: now, data: parsed };
    return { ...parsed, cached: false };
  } catch (err) {
    if (kursCache) {
      return {
        ...kursCache.data,
        cached: true,
        stale: true,
        warning: err instanceof Error ? err.message : 'Gagal memperbarui kurs live',
      };
    }
    return {
      ok: false,
      source: 'Fallback Lokal',
      kmkNumber: 'Offline / Gagal Terhubung',
      effectivePeriod: 'Gunakan pembaruan ulang atau input manual',
      fetchedAt: new Date().toISOString(),
      error: err instanceof Error ? err.message : 'Gagal mengambil Kurs Pajak Kemenkeu',
      rates: {
        USD: 18430,
        EUR: 19742.31,
        CNY: 2746.63,
        JPY: 113.8784,
        SGD: 14163.61,
        KRW: 13.74,
        IDR: 1,
      },
      allRates: [],
    };
  } finally {
    clearTimeout(timeout);
  }
}

const server = http.createServer(async (req, res) => {
  const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const urlPath = reqUrl.pathname;

  if (urlPath === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true }));
    return;
  }

  if (urlPath === '/api/kurs-pajak') {
    const force = reqUrl.searchParams.get('refresh') === '1';
    const data = await fetchLiveKursPajak(force);
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': force ? 'no-store' : 'public, max-age=300',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(JSON.stringify(data));
    return;
  }

  const safePath = path.normalize(urlPath).replace(/^(\.\.(\/|\\|$))+/, '');
  let filePath = path.join(DIST_DIR, safePath === '/' ? 'index.html' : safePath);

  if (!filePath.startsWith(DIST_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    ...(ext === '.html' ? { 'Cache-Control': 'no-cache' } : { 'Cache-Control': 'public, max-age=31536000, immutable' }),
  });
  fs.createReadStream(filePath).pipe(res);
});

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  server.listen(PORT, HOST, () => {
    console.log(`Pabean Hub ready at http://${HOST}:${PORT}`);
  });
}
