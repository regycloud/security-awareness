<?php

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit('Forbidden');
}

require_once __DIR__ . '/config/database.php';

$username = readline('Admin username: ');
$password = readline('Admin password: ');

if (strlen($password) < 12) {
    exit("Password must be at least 12 characters.\n");
}

$hash = password_hash($password, PASSWORD_DEFAULT);

$stmt = $pdo->prepare(
    'INSERT INTO admins (username, password_hash)
     VALUES (:username, :password_hash)'
);

$stmt->execute([
    'username' => $username,
    'password_hash' => $hash
]);

echo "Admin created successfully.\n";