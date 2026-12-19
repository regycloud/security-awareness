<?php

require_once __DIR__ . '/../config/csrf.php';

function requireAdmin()
{
    // Check admin authentication
    if (!isset($_SESSION['admin_id'])) {
        http_response_code(401);

        header('Content-Type: application/json; charset=utf-8');

        echo json_encode([
            'status' => 'error',
            'message' => 'Unauthorized'
        ]);

        exit;
    }

    // Validate CSRF token for state-changing requests
    requireCsrf();
}