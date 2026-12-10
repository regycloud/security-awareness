<?php

header('Content-Type: application/json');

require_once __DIR__ . '/../config/session.php';

if (!isset($_SESSION['admin_id'])) {
    http_response_code(401);

    exit(json_encode([
        'status' => 'error',
        'authenticated' => false
    ]));
}

echo json_encode([
    'status' => 'success',
    'authenticated' => true,
    'admin' => [
        'id' => $_SESSION['admin_id'],
        'username' => $_SESSION['admin_username']
    ]
]);