<?php

header('Content-Type: application/json; charset=utf-8');

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/session.php';
require_once __DIR__ . '/../config/csrf.php';

const MAX_LOGIN_ATTEMPTS = 5;
const LOGIN_BLOCK_MINUTES = 15;

/**
 * Send JSON response and terminate execution.
 */
function respond($statusCode, $data)
{
    http_response_code($statusCode);
    echo json_encode($data);
    exit;
}

/**
 * Validate HTTP method.
 */
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');

    respond(405, [
        'status' => 'error',
        'message' => 'Method not allowed'
    ]);
}

/**
 * Read and validate request body.
 */
$input = json_decode(file_get_contents('php://input'), true);

if (!is_array($input)) {
    respond(400, [
        'status' => 'error',
        'message' => 'Invalid request data'
    ]);
}

$username = $input['username'] ?? '';
$password = $input['password'] ?? '';

if (!is_string($username) || !is_string($password)) {
    respond(400, [
        'status' => 'error',
        'message' => 'Invalid request data'
    ]);
}

$username = trim($username);

if ($username === '' || $password === '') {
    respond(400, [
        'status' => 'error',
        'message' => 'Username and password are required'
    ]);
}

if (strlen($username) > 100 || strlen($password) > 4096) {
    respond(400, [
        'status' => 'error',
        'message' => 'Invalid request data'
    ]);
}

/**
 * Retrieve application hashing secret.
 * Stored outside the public web directory.
 */
$secret = $config['app_hash_secret'] ?? '';

if (!is_string($secret) || strlen($secret) < 32) {
    error_log('Login error: application hashing secret is missing or invalid.');

    respond(500, [
        'status' => 'error',
        'message' => 'Unable to process login request'
    ]);
}

/**
 * Generate privacy-preserving identifiers.
 */
$ipAddress = $_SERVER['REMOTE_ADDR'] ?? 'unknown';

$usernameHash = hash_hmac(
    'sha256',
    strtolower($username),
    $secret
);

$ipHash = hash_hmac(
    'sha256',
    $ipAddress,
    $secret
);

try {

    /**
     * Begin transaction.
     */
    $pdo->beginTransaction();

    /**
     * Ensure rate-limit record exists.
     *
     * ON DUPLICATE KEY UPDATE prevents simultaneous
     * first-time login requests from creating duplicate rows.
     */
    $stmt = $pdo->prepare("
        INSERT INTO login_attempts (
            username_hash,
            ip_hash,
            attempts,
            first_attempt_at,
            last_attempt_at,
            blocked_until
        )
        VALUES (?, ?, 0, NOW(), NOW(), NULL)
        ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)
    ");

    $stmt->execute([
        $usernameHash,
        $ipHash
    ]);

    /**
     * Lock the rate-limit record.
     */
    $stmt = $pdo->prepare("
        SELECT
            id,
            attempts,
            blocked_until
        FROM login_attempts
        WHERE username_hash = ?
          AND ip_hash = ?
        LIMIT 1
        FOR UPDATE
    ");

    $stmt->execute([
        $usernameHash,
        $ipHash
    ]);

    $attempt = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$attempt) {
        throw new RuntimeException('Rate-limit record unavailable.');
    }

    /**
     * Check active block period.
     */
    if ($attempt['blocked_until'] !== null) {

        $stmt = $pdo->prepare("
            SELECT blocked_until > NOW()
            FROM login_attempts
            WHERE id = ?
        ");

        $stmt->execute([
            $attempt['id']
        ]);

        $isBlocked = (int) $stmt->fetchColumn();

        if ($isBlocked === 1) {

            $pdo->commit();

            respond(429, [
                'status' => 'error',
                'message' => 'Too many login attempts. Please try again later.'
            ]);
        }

        /**
         * Block period has expired.
         * Reset failed attempts.
         */
        $stmt = $pdo->prepare("
            UPDATE login_attempts
            SET
                attempts = 0,
                blocked_until = NULL,
                first_attempt_at = NOW(),
                last_attempt_at = NOW()
            WHERE id = ?
        ");

        $stmt->execute([
            $attempt['id']
        ]);

        $attempt['attempts'] = 0;
        $attempt['blocked_until'] = null;
    }

    /**
     * Find administrator account.
     */
    $stmt = $pdo->prepare("
        SELECT
            id,
            username,
            password_hash
        FROM admins
        WHERE username = :username
        LIMIT 1
    ");

    $stmt->execute([
        ':username' => $username
    ]);

    $admin = $stmt->fetch(PDO::FETCH_ASSOC);

    /**
     * Verify credentials.
     */
    $validCredentials = $admin &&
        password_verify(
            $password,
            $admin['password_hash']
        );

    /**
     * Handle failed login.
     */
    if (!$validCredentials) {

        $stmt = $pdo->prepare("
            UPDATE login_attempts
            SET
                attempts = attempts + 1,
                last_attempt_at = NOW(),
                blocked_until = CASE
                    WHEN attempts + 1 >= ?
                    THEN DATE_ADD(
                        NOW(),
                        INTERVAL ? MINUTE
                    )
                    ELSE NULL
                END
            WHERE id = ?
        ");

        $stmt->execute([
            MAX_LOGIN_ATTEMPTS,
            LOGIN_BLOCK_MINUTES,
            $attempt['id']
        ]);

        $pdo->commit();

        respond(401, [
            'status' => 'error',
            'message' => 'Invalid username or password'
        ]);
    }

    /**
     * Successful login.
     * Clear failed login counter.
     */
    $stmt = $pdo->prepare("
        DELETE FROM login_attempts
        WHERE username_hash = ?
          AND ip_hash = ?
    ");

    $stmt->execute([
        $usernameHash,
        $ipHash
    ]);

    $pdo->commit();

    /**
     * Regenerate session ID to prevent session fixation.
     */
    session_regenerate_id(true);

    $_SESSION['admin_id'] = (int) $admin['id'];
    $_SESSION['admin_username'] = $admin['username'];

    /**
     * Generate CSRF token for authenticated requests.
     */
    $csrfToken = getCsrfToken();

    /**
     * Return successful response.
     */
    respond(200, [
        'status' => 'success',
        'message' => 'Login successful',
        'admin' => [
            'id' => (int) $admin['id'],
            'username' => $admin['username']
        ],
        'csrf_token' => $csrfToken
    ]);

} catch (Throwable $e) {

    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }

    error_log(
        'Login processing error: ' . $e->getMessage()
    );

    respond(500, [
        'status' => 'error',
        'message' => 'Unable to process login request'
    ]);
}