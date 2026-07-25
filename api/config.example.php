<?php

declare(strict_types=1);

/*
 * Copy this file to config.php and replace the placeholder values.
 * Keep config.php out of version control and confirm it is blocked by Apache.
 */
return [
    'app_secret' => 'replace-with-a-long-random-string',
    'allowed_host' => 'www.brionenterprises.in',

    'otp' => [
        'provider' => 'msg91',
        'auth_key' => 'replace-with-msg91-auth-key',
        'template_id' => 'replace-with-approved-msg91-template-id',
        'country_code' => '91',
        'cooldown_seconds' => 45,
        'max_requests_per_hour' => 5,
    ],

    'lead' => [
        'recipient' => 'mail@brionenterprises.in',
        'from' => 'website@brionenterprises.in',

        /*
         * Optional: add a CRM, Google Sheets automation, or Zapier/Make webhook.
         * Leave blank to use the shared host's PHP mail() function only.
         */
        'webhook_url' => '',
        'webhook_bearer_token' => '',
    ],
];
