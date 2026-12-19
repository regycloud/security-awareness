<?php

header('Content-Type: application/json; charset=utf-8');

require_once __DIR__ . '/../config/session.php';
require_once __DIR__ . '/../config/csrf.php';

if (!isset($_SESSION['admin_id'])) {
    http_response_code(401);

    exit(json_encode([
        'status' => 'error',
        'authenticated' => false
    ]));
}

// Generate or retrieve CSRF token
$csrfToken = getCsrfToken();

echo json_encode([
    'status' => 'success',
    'authenticated' => true,
    'admin' => [
        'id' => (int) $_SESSION['admin_id'],
        'username' => $_SESSION['admin_username']
    ],
    'csrf_token' => $csrfToken
]);