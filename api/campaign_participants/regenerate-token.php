<?php

header('Content-Type: application/json; charset=utf-8');

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../middleware/auth.php';

requireAdmin();

function respond($statusCode, $status, $message, $data = null)
{
    http_response_code($statusCode);

    echo json_encode([
        'status' => $status,
        'message' => $message,
        'data' => $data
    ]);

    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');

    respond(405, 'error', 'Method not allowed.');
}

try {

    $input = json_decode(file_get_contents('php://input'), true);

    if (!is_array($input)) {
        respond(400, 'error', 'Invalid JSON request.');
    }

    $assignmentId = (int) ($input['assignment_id'] ?? 0);

    if ($assignmentId <= 0) {
        respond(422, 'error', 'Assignment ID is required.');
    }

    // Check assignment exists
    $stmt = $pdo->prepare("
        SELECT id, campaign_id, participant_id
        FROM campaign_participants
        WHERE id = ?
        LIMIT 1
    ");

    $stmt->execute([$assignmentId]);

    $assignment = $stmt->fetch();

    if (!$assignment) {
        respond(404, 'error', 'Assignment not found.');
    }

    // Generate new tracking token
    $rawToken = bin2hex(random_bytes(32));
    $tokenHash = hash('sha256', $rawToken);

    // Replace existing token hash
    $stmt = $pdo->prepare("
        UPDATE campaign_participants
        SET tracking_token_hash = ?
        WHERE id = ?
    ");

    $stmt->execute([
        $tokenHash,
        $assignmentId
    ]);

    respond(200, 'success', 'Tracking token regenerated successfully.', [
        'assignment_id' => $assignmentId,
        'campaign_id' => (int) $assignment['campaign_id'],
        'participant_id' => (int) $assignment['participant_id'],
        'tracking_token' => $rawToken
    ]);

} catch (Throwable $e) {

    error_log('Regenerate Tracking Token Error: ' . $e->getMessage());

    respond(500, 'error', 'Internal server error.');
}