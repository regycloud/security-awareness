<?php

require_once __DIR__ . '/../config/session.php';

function requireAdmin()
{
    if (!isset($_SESSION['admin_id'])) {

        http_response_code(401);

        header('Content-Type: application/json');

        echo json_encode([
            'status' => 'error',
            'message' => 'Unauthorized'
        ]);

        exit;
    }
}