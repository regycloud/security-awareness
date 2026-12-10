<?php

header('Content-Type: application/json');

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/session.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    exit(json_encode([
        'status' => 'error',
        'message' => 'Method not allowed'
    ]));
}

$input = json_decode(file_get_contents('php://input'), true);

$username = trim($input['username'] ?? '');
$password = $input['password'] ?? '';

if ($username === '' || $password === '') {
    http_response_code(400);
    exit(json_encode([
        'status' => 'error',
        'message' => 'Username and password are required'
    ]));
}

$stmt = $pdo->prepare(
    'SELECT id, username, password_hash
     FROM admins
     WHERE username = :username
     LIMIT 1'
);

$stmt->execute([
    'username' => $username
]);

$admin = $stmt->fetch();

if (!$admin || !password_verify($password, $admin['password_hash'])) {
    http_response_code(401);

    exit(json_encode([
        'status' => 'error',
        'message' => 'Invalid username or password'
    ]));
}

session_regenerate_id(true);

$_SESSION['admin_id'] = $admin['id'];
$_SESSION['admin_username'] = $admin['username'];

echo json_encode([
    'status' => 'success',
    'message' => 'Login successful',
    'admin' => [
        'id' => $admin['id'],
        'username' => $admin['username']
    ]
]);