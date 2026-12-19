<?php

$mailConfigPath = '/home/u887211091/private/mail_config.php';

if (!file_exists($mailConfigPath)) {
    throw new RuntimeException('Mail configuration file not found.');
}

$mailConfig = require $mailConfigPath;

$requiredKeys = [
    'host',
    'port',
    'encryption',
    'username',
    'password',
    'from_email',
    'from_name'
];

foreach ($requiredKeys as $key) {
    if (
        !array_key_exists($key, $mailConfig) ||
        !is_scalar($mailConfig[$key]) ||
        trim((string) $mailConfig[$key]) === ''
    ) {
        throw new RuntimeException(
            'Invalid mail configuration: ' . $key
        );
    }
}

$mailConfig['port'] = (int) $mailConfig['port'];

if ($mailConfig['port'] < 1 || $mailConfig['port'] > 65535) {
    throw new RuntimeException('Invalid SMTP port.');
}

if (!in_array($mailConfig['encryption'], ['ssl', 'tls'], true)) {
    throw new RuntimeException('Invalid SMTP encryption.');
}

if (!filter_var($mailConfig['from_email'], FILTER_VALIDATE_EMAIL)) {
    throw new RuntimeException('Invalid sender email address.');
}

return $mailConfig;