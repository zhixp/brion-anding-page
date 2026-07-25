<?php

declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

$input = read_json_body();
$phone = clean_indian_phone($input['phone'] ?? '');
$otp = clean_otp($input['otp'] ?? '');
$enquiry = $_SESSION['brion_enquiry'] ?? null;

if (!is_array($enquiry) || !hash_equals((string) ($enquiry['phone'] ?? ''), $phone)) {
    json_response(['ok' => false, 'message' => 'Request a new OTP for this number.'], 409);
}

if ((int) ($enquiry['otp_sent_at'] ?? 0) < time() - 600) {
    unset($_SESSION['brion_enquiry']);
    json_response(['ok' => false, 'message' => 'This OTP has expired. Request a new one.'], 410);
}

$attempts = (int) ($enquiry['verify_attempts'] ?? 0);
if ($attempts >= 5) {
    unset($_SESSION['brion_enquiry']);
    json_response(['ok' => false, 'message' => 'Too many attempts. Request a new OTP.'], 429);
}

$_SESSION['brion_enquiry']['verify_attempts'] = $attempts + 1;
$authKey = trim((string) ($brionConfig['otp']['auth_key'] ?? ''));
$query = http_build_query([
    'otp' => $otp,
    'mobile' => msg91_mobile($brionConfig, $phone),
]);

$provider = http_request(
    'GET',
    'https://control.msg91.com/api/v5/otp/verify?' . $query,
    ['authkey: ' . $authKey]
);

$message = strtolower((string) ($provider['body']['message'] ?? ''));
$providerType = strtolower((string) ($provider['body']['type'] ?? ''));
$verified = $provider['status'] >= 200
    && $provider['status'] < 300
    && ($providerType === 'success' || str_contains($message, 'verified success'));

if (!$verified) {
    json_response(['ok' => false, 'message' => 'That OTP is invalid or has expired.'], 422);
}

session_regenerate_id(true);
$_SESSION['brion_enquiry']['verified'] = true;
$_SESSION['brion_enquiry']['verified_at'] = time();

json_response(['ok' => true, 'message' => 'Mobile number verified.']);
