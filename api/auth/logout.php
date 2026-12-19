<?php

header('Content-Type: application/json; charset=utf-8');

require_once __DIR__ . '/../config/session.php';
require_once __DIR__ . '/../config/csrf.php';

// Only allow POST
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);

    exit(json_encode([
        'status' => 'error',
        'message' => 'Method not allowed'
    ]));
}

// Ensure admin is authenticated
if (!isset($_SESSION['admin_id'])) {
    http_response_code(401);

    exit(json_encode([
        'status' => 'error',
        'message' => 'Unauthorized'
    ]));
}

// Validate CSRF token
requireCsrf();

// Clear session data
$_SESSION = [];

// Remove session cookie
if (ini_get('session.use_cookies')) {
    $params = session_get_cookie_params();

    setcookie(session_name(), '', [
        'expires' => time() - 42000,
        'path' => $params['path'],
        'domain' => $params['domain'],
        'secure' => $params['secure'],
        'httponly' => $params['httponly'],
        'samesite' => $params['samesite'] ?? 'Lax'
    ]);
}

// Destroy session
session_destroy();

echo json_encode([
    'status' => 'success',
    'message' => 'Logout successful'
]);