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
        !isset($mailConfig[$key]) ||
        !is_string($mailConfig[$key]) ||
        trim($mailConfig[$key]) === ''
    ) {
        throw new RuntimeException(
            'Invalid mail configuration: ' . $key
        );
    }
}

if (!filter_var($mailConfig['from_email'], FILTER_VALIDATE_EMAIL)) {
    throw new RuntimeException('Invalid sender email address.');
}

return $mailConfig;