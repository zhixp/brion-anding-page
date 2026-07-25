<?php

declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

$input = read_json_body();
$name = clean_name($input['name'] ?? '');
$phone = clean_indian_phone($input['phone'] ?? '');
$consent = ($input['consent'] ?? false) === true;
$range = (string) ($input['investmentRange'] ?? '');
$source = substr((string) filter_var((string) ($input['source'] ?? ''), FILTER_SANITIZE_URL), 0, 500);
$enquiry = $_SESSION['brion_enquiry'] ?? null;

$rangeLabels = [
    'below-50l' => 'Below INR 50 lakh',
    '50l-2cr' => 'INR 50 lakh to INR 2 crore',
    '2cr-5cr' => 'INR 2 crore to INR 5 crore',
    '5cr-plus' => 'INR 5 crore+',
];

if (!isset($rangeLabels[$range])) {
    json_response(['ok' => false, 'message' => 'Choose a valid capital range.'], 422);
}

if (!$consent || !is_array($enquiry) || ($enquiry['verified'] ?? false) !== true) {
    json_response(['ok' => false, 'message' => 'Complete mobile verification before submitting.'], 403);
}

if (
    !hash_equals((string) ($enquiry['phone'] ?? ''), $phone)
    || !hash_equals((string) ($enquiry['name'] ?? ''), $name)
) {
    json_response(['ok' => false, 'message' => 'The verified details do not match. Please start again.'], 409);
}

if ((int) ($enquiry['verified_at'] ?? 0) < time() - 1800) {
    unset($_SESSION['brion_enquiry']);
    json_response(['ok' => false, 'message' => 'Your verification expired. Please start again.'], 410);
}

$leadConfig = $brionConfig['lead'] ?? [];
$recipient = filter_var((string) ($leadConfig['recipient'] ?? ''), FILTER_VALIDATE_EMAIL);
$from = filter_var((string) ($leadConfig['from'] ?? ''), FILTER_VALIDATE_EMAIL);
$submittedAt = gmdate('Y-m-d H:i:s') . ' UTC';
$requestId = bin2hex(random_bytes(8));
$sent = false;

$lead = [
    'request_id' => $requestId,
    'submitted_at' => $submittedAt,
    'name' => $name,
    'phone' => '+91' . $phone,
    'capital_range' => $rangeLabels[$range],
    'consent' => true,
    'source' => $source,
];

if ($recipient && $from) {
    $subject = 'New verified website enquiry';
    $body = implode(PHP_EOL, [
        'A new verified enquiry was submitted on the Brion website.',
        '',
        'Name: ' . $name,
        'Phone: +91 ' . $phone,
        'Capital range: ' . $rangeLabels[$range],
        'Submitted: ' . $submittedAt,
        'Source: ' . $source,
        'Request ID: ' . $requestId,
        '',
        'The visitor consented to contact about this enquiry.',
    ]);
    $headers = [
        'From: Brion Website <' . $from . '>',
        'Reply-To: ' . $from,
        'Content-Type: text/plain; charset=UTF-8',
        'X-Mailer: PHP/' . PHP_VERSION,
    ];
    $sent = @mail($recipient, $subject, $body, implode("\r\n", $headers));
}

$webhookUrl = filter_var((string) ($leadConfig['webhook_url'] ?? ''), FILTER_VALIDATE_URL);
if ($webhookUrl) {
    $headers = ['Content-Type: application/json'];
    $token = trim((string) ($leadConfig['webhook_bearer_token'] ?? ''));
    if ($token !== '') {
        $headers[] = 'Authorization: Bearer ' . $token;
    }

    $webhook = http_request('POST', $webhookUrl, $headers, json_encode($lead, JSON_UNESCAPED_SLASHES));
    if ($webhook['status'] >= 200 && $webhook['status'] < 300) {
        $sent = true;
    } else {
        error_log('Brion lead webhook failed: ' . json_encode([
            'request_id' => $requestId,
            'status' => $webhook['status'],
            'error' => $webhook['error'],
        ]));
    }
}

if (!$sent) {
    error_log('Brion lead notification failed: ' . $requestId);
    json_response([
        'ok' => false,
        'message' => 'We could not record the enquiry. Please call or WhatsApp +91 77180 78098.',
    ], 503);
}

unset($_SESSION['brion_enquiry']);
json_response(['ok' => true, 'message' => 'Enquiry received.', 'requestId' => $requestId]);
