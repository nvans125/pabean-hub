<?php

declare(strict_types=1);

namespace PabeanHub\Services;

final class KursPajakService
{
    public const DEFAULT_URL = 'https://fiskal.kemenkeu.go.id/informasi-publik/kurs-pajak';

    public static function parseIdNumber(string $raw): float
    {
        $clean = trim(str_replace(['Rp', ' ', "\u{00A0}"], '', $raw));
        $clean = str_replace('.', '', $clean);
        $clean = str_replace(',', '.', $clean);
        return is_numeric($clean) ? (float) $clean : 0.0;
    }

    public static function fetchFromKemenkeu(string $url = self::DEFAULT_URL): array
    {
        if (!function_exists('curl_init')) {
            return ['ok' => false, 'error' => 'Ekstensi cURL PHP tidak aktif.'];
        }

        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_FOLLOWLOCATION => true,
            CURLOPT_TIMEOUT => 12,
            CURLOPT_CONNECTTIMEOUT => 6,
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_USERAGENT => 'Mozilla/5.0 (compatible; PabeanHub/2.0; +https://fiskal.kemenkeu.go.id)',
        ]);
        $html = curl_exec($ch);
        $httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $curlErr = curl_error($ch);
        curl_close($ch);

        if ($html === false || $httpCode >= 400 || strlen((string) $html) < 500) {
            return [
                'ok' => false,
                'error' => $curlErr !== '' ? $curlErr : "HTTP {$httpCode} saat mengambil Kurs Pajak Kemenkeu.",
            ];
        }

        return self::parseHtml((string) $html);
    }

    public static function parseHtml(string $html): array
    {
        libxml_use_internal_errors(true);
        $dom = new \DOMDocument();
        $loaded = @$dom->loadHTML('<?xml encoding="utf-8" ?>' . $html);
        libxml_clear_errors();
        if (!$loaded) {
            return ['ok' => false, 'error' => 'Gagal membaca struktur HTML halaman Kurs Pajak.'];
        }

        $xp = new \DOMXPath($dom);
        $textAll = preg_replace('/\s+/', ' ', $dom->textContent ?? '') ?? '';

        $kmkNumber = '';
        if (preg_match('/KMK\s+Nomor\s+([A-Za-z0-9\/\.\-]+)/i', $textAll, $m)) {
            $kmkNumber = 'KMK Nomor ' . trim($m[1]);
        }

        $effectivePeriod = '';
        if (preg_match('/Tanggal\s+berlaku:\s*([0-9]{1,2}\s+[A-Za-z]+\s+[0-9]{4}\s*-\s*[0-9]{1,2}\s+[A-Za-z]+\s+[0-9]{4})/i', $textAll, $m)) {
            $effectivePeriod = trim($m[1]);
        }

        $rows = $xp->query('//table//tbody//tr');
        $rates = [];
        if ($rows !== false) {
            foreach ($rows as $tr) {
                $tds = $xp->query('td', $tr);
                if ($tds === false || $tds->length < 3) {
                    continue;
                }
                $nameRaw = trim(preg_replace('/\s+/', ' ', $tds->item(1)->textContent ?? '') ?? '');
                $valueRaw = trim($tds->item(2)->textContent ?? '');
                $changeRaw = $tds->length >= 4 ? trim($tds->item(3)->textContent ?? '') : '0';

                if (!preg_match('/\b([A-Z]{3})\b\s*$/', $nameRaw, $cm)) {
                    continue;
                }
                $code = $cm[1];
                $cleanName = trim(preg_replace('/\s*' . preg_quote($code, '/') . '\s*$/', '', $nameRaw) ?? $nameRaw);
                $rawNum = self::parseIdNumber($valueRaw);
                if ($rawNum <= 0) {
                    continue;
                }
                // Kemenkeu publishes JPY per 100 Yen
                $unit = $code === 'JPY' ? 100 : 1;
                $rateIdr = $rawNum / $unit;
                $changeIdr = self::parseIdNumber($changeRaw) / $unit;

                $rates[] = [
                    'currency_code' => $code,
                    'currency_name' => $cleanName,
                    'rate_raw' => $rawNum,
                    'unit' => $unit,
                    'rate_idr' => $rateIdr,
                    'change_idr' => $changeIdr,
                    'kmk_number' => $kmkNumber,
                    'effective_period' => $effectivePeriod,
                    'source' => 'Kemenkeu (fiskal.kemenkeu.go.id)',
                ];
            }
        }

        if (empty($rates)) {
            return ['ok' => false, 'error' => 'Tabel Kurs Pajak tidak ditemukan pada halaman Kemenkeu.'];
        }

        // Ensure IDR base row exists
        $rates[] = [
            'currency_code' => 'IDR',
            'currency_name' => 'Rupiah Indonesia',
            'rate_raw' => 1.0,
            'unit' => 1,
            'rate_idr' => 1.0,
            'change_idr' => 0.0,
            'kmk_number' => $kmkNumber,
            'effective_period' => $effectivePeriod,
            'source' => 'Basis Rupiah',
        ];

        return [
            'ok' => true,
            'kmk_number' => $kmkNumber,
            'effective_period' => $effectivePeriod,
            'rates' => $rates,
        ];
    }
}
