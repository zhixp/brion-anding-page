<?php

declare(strict_types=1);

const BRION_API_DIR = __DIR__;

function json_response(array $payload, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store, private');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($payload, JSON_UNESCAPED_SLASHES);
    exit;
}

function require_post(): void
{
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
        header('Allow: POST');
        json_response(['ok' => false, 'message' => 'Method not allowed.'], 405);
    }
}

function read_json_body(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || strlen($raw) > 8192) {
        json_response(['ok' => false, 'message' => 'Invalid request.'], 400);
    }

    $data = json_decode($raw, true);
    if (!is_array($data)) {
        json_response(['ok' => false, 'message' => 'Invalid JSON request.'], 400);
    }

    return $data;
}

function load_config(): array
{
    $path = BRION_API_DIR . DIRECTORY_SEPARATOR . 'config.php';
    if (!is_file($path)) {
        json_response([
            'ok' => false,
            'message' => 'The enquiry service is not configured yet. Please call +91 77180 78098.',
        ], 503);
    }

    $config = require $path;
    if (!is_array($config)) {
        json_response(['ok' => false, 'message' => 'Invalid server configuration.'], 500);
    }

    return $config;
}

function start_secure_session(): void
{
    $secure = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
    session_set_cookie_params([
        'lifetime' => 1800,
        'path' => '/',
        'secure' => $secure,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);

    if (session_status() !== PHP_SESSION_ACTIVE) {
        session_start();
    }
}

function enforce_same_origin(array $config): void
{
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if ($origin === '') {
        return;
    }

    $originHost = parse_url($origin, PHP_URL_HOST);
    $requestHost = preg_replace('/:\d+$/', '', $_SERVER['HTTP_HOST'] ?? '');
    $allowedHost = (string) ($config['allowed_host'] ?? $requestHost);
    $allowed = array_unique(array_filter([$requestHost, $allowedHost, 'brionenterprises.in', 'www.brionenterprises.in']));

    if (!is_string($originHost) || !in_array($originHost, $allowed, true)) {
        json_response(['ok' => false, 'message' => 'Invalid request origin.'], 403);
    }
}

function clean_name(mixed $value): string
{
    $name = trim((string) $value);
    $name = preg_replace('/\s+/', ' ', $name) ?? '';
    $characterCount = preg_match_all('/./us', $name, $characters);
    if ($characterCount === false || $characterCount < 2 || $characterCount > 80 || !preg_match('/[\p{L}]/u', $name)) {
        json_response(['ok' => false, 'message' => 'Enter a valid full name.'], 422);
    }
    return $name;
}

function clean_indian_phone(mixed $value): string
{
    $phone = preg_replace('/\D+/', '', (string) $value) ?? '';
    if (!preg_match('/^[6-9]\d{9}$/', $phone)) {
        json_response(['ok' => false, 'message' => 'Enter a valid 10-digit Indian mobile number.'], 422);
    }
    return $phone;
}

function clean_otp(mixed $value): string
{
    $otp = preg_replace('/\D+/', '', (string) $value) ?? '';
    if (!preg_match('/^\d{4,6}$/', $otp)) {
        json_response(['ok' => false, 'message' => 'Enter the OTP sent to your number.'], 422);
    }
    return $otp;
}

function client_ip(): string
{
    return (string) ($_SERVER['REMOTE_ADDR'] ?? 'unknown');
}

function enforce_rate_limit(array $config, string $phone): void
{
    $otp = $config['otp'] ?? [];
    $cooldown = max(30, (int) ($otp['cooldown_seconds'] ?? 45));
    $maxPerHour = max(1, (int) ($otp['max_requests_per_hour'] ?? 5));
    $secret = (string) ($config['app_secret'] ?? 'brion-rate-limit');
    $key = hash_hmac('sha256', client_ip() . '|' . $phone, $secret);
    $dir = rtrim(sys_get_temp_dir(), DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR . 'brion-otp-limits';

    if (!is_dir($dir) && !mkdir($dir, 0700, true) && !is_dir($dir)) {
        json_response(['ok' => false, 'message' => 'Unable to process the request right now.'], 503);
    }

    $path = $dir . DIRECTORY_SEPARATOR . $key . '.json';
    $now = time();
    $attempts = [];

    if (is_file($path)) {
        $stored = json_decode((string) file_get_contents($path), true);
        if (is_array($stored)) {
            $attempts = array_values(array_filter($stored, static fn ($stamp): bool => is_int($stamp) && $stamp > $now - 3600));
        }
    }

    $lastAttempt = $attempts === [] ? 0 : max($attempts);
    if ($lastAttempt > $now - $cooldown) {
        json_response(['ok' => false, 'message' => 'Please wait before requesting another OTP.'], 429);
    }

    if (count($attempts) >= $maxPerHour) {
        json_response(['ok' => false, 'message' => 'Too many OTP requests. Please try again later.'], 429);
    }

    $attempts[] = $now;
    file_put_contents($path, json_encode($attempts), LOCK_EX);
}

function http_request(string $method, string $url, array $headers = [], ?string $body = null): array
{
    if (!function_exists('curl_init')) {
        json_response(['ok' => false, 'message' => 'The server is missing the PHP cURL extension.'], 503);
    }

    $curl = curl_init($url);
    curl_setopt_array($curl, [
        CURLOPT_CUSTOMREQUEST => $method,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 5,
        CURLOPT_TIMEOUT => 12,
        CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_HTTPHEADER => $headers,
        CURLOPT_POSTFIELDS => $body,
    ]);

    $responseBody = curl_exec($curl);
    $status = (int) curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
    $error = curl_error($curl);
    curl_close($curl);

    if ($responseBody === false || $error !== '') {
        return ['status' => 0, 'body' => null, 'error' => $error ?: 'Network request failed.'];
    }

    return [
        'status' => $status,
        'body' => json_decode($responseBody, true),
        'raw' => $responseBody,
        'error' => null,
    ];
}

function msg91_mobile(array $config, string $phone): string
{
    $countryCode = preg_replace('/\D+/', '', (string) ($config['otp']['country_code'] ?? '91')) ?: '91';
    return $countryCode . $phone;
}

require_post();
$brionConfig = load_config();
enforce_same_origin($brionConfig);
start_secure_session();
