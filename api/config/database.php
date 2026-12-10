<?php

$productionConfig = '/home/u887211091/private/db_config.php';

if (file_exists($productionConfig)) {
    // Hostinger production
    $config = require $productionConfig;
} else {
    // Local development
    $envFile = dirname(__DIR__, 2) . '/.env';

    if (!file_exists($envFile)) {
        throw new RuntimeException('.env file not found');
    }

    $env = parse_ini_file($envFile, false, INI_SCANNER_RAW);

    if ($env === false) {
        throw new RuntimeException('Unable to read .env file');
    }

    $config = [
        'host' => $env['DB_HOST'] ?? '',
        'dbname' => $env['DB_NAME'] ?? '',
        'username' => $env['DB_USER'] ?? '',
        'password' => $env['DB_PASS'] ?? ''
    ];
}

try {
    $pdo = new PDO(
        "mysql:host={$config['host']};dbname={$config['dbname']};charset=utf8mb4",
        $config['username'],
        $config['password'],
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false
        ]
    );

} catch (PDOException $e) {
    error_log('Database error: ' . $e->getMessage());

    http_response_code(500);

    exit(json_encode([
        'status' => 'error',
        'message' => 'Database connection failed'
    ]));
}