<?php

declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

$input = read_json_body();
$name = clean_name($input['name'] ?? '');
$phone = clean_indian_phone($input['phone'] ?? '');
$consent = ($input['consent'] ?? false) === true;

if (!$consent) {
    json_response(['ok' => false, 'message' => 'Contact consent is required for this enquiry.'], 422);
}

$otpConfig = $brionConfig['otp'] ?? [];
if (($otpConfig['provider'] ?? '') !== 'msg91') {
    json_response(['ok' => false, 'message' => 'Unsupported OTP provider configuration.'], 500);
}

$authKey = trim((string) ($otpConfig['auth_key'] ?? ''));
$templateId = trim((string) ($otpConfig['template_id'] ?? ''));
if ($authKey === '' || str_starts_with($authKey, 'replace-') || $templateId === '' || str_starts_with($templateId, 'replace-')) {
    json_response(['ok' => false, 'message' => 'The OTP service is not configured yet. Please call +91 77180 78098.'], 503);
}

enforce_rate_limit($brionConfig, $phone);

$query = http_build_query([
    'template_id' => $templateId,
    'mobile' => msg91_mobile($brionConfig, $phone),
    'authkey' => $authKey,
]);

$provider = http_request(
    'POST',
    'https://control.msg91.com/api/v5/otp?' . $query,
    ['Content-Type: application/json'],
    '{}'
);

$providerType = strtolower((string) ($provider['body']['type'] ?? ''));
if ($provider['status'] < 200 || $provider['status'] >= 300 || $providerType !== 'success') {
    error_log('Brion OTP send failed: ' . json_encode([
        'status' => $provider['status'],
        'provider' => $provider['body'],
        'error' => $provider['error'],
    ]));
    json_response(['ok' => false, 'message' => 'We could not send the OTP. Please try again or call the Brion team.'], 502);
}

session_regenerate_id(true);
$_SESSION['brion_enquiry'] = [
    'name' => $name,
    'phone' => $phone,
    'consent' => true,
    'otp_sent_at' => time(),
    'verified' => false,
    'verify_attempts' => 0,
];

json_response(['ok' => true, 'message' => 'OTP sent.']);
