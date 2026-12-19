<?php

header('Content-Type: application/json; charset=utf-8');

require_once __DIR__ . '/../config/database.php';

/**
 * JSON response helper
 */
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

try {

    // Only allow POST requests
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        header('Allow: POST');
        respond(405, 'error', 'Method not allowed.');
    }

    // Read JSON request
    $input = json_decode(file_get_contents('php://input'), true);

    if (!is_array($input)) {
        respond(400, 'error', 'Invalid JSON request.');
    }

    $token = $input['token'] ?? '';
    $eventType = $input['event_type'] ?? '';

    // Validate tracking token
    if (
        !is_string($token) ||
        !preg_match('/^[a-f0-9]{64}$/', $token)
    ) {
        respond(400, 'error', 'Invalid tracking token.');
    }

    // Allowed tracking events
    $allowedEvents = [
        'email_opened',
        'link_clicked',
        'form_demo_interacted',
        'upload_demo_interacted',
        'reported_email'
    ];

    if (
        !is_string($eventType) ||
        !in_array($eventType, $allowedEvents, true)
    ) {
        respond(400, 'error', 'Invalid event type.');
    }

    // Hash raw token before database lookup
    $tokenHash = hash('sha256', $token);

    // Find assignment and campaign information
    $stmt = $pdo->prepare("
        SELECT
            cp.id AS assignment_id,
            c.status,
            c.start_date,
            c.end_date
        FROM campaign_participants cp
        INNER JOIN campaigns c
            ON c.id = cp.campaign_id
        WHERE cp.tracking_token_hash = ?
        LIMIT 1
    ");

    $stmt->execute([$tokenHash]);

    $assignment = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$assignment) {
        respond(404, 'error', 'Tracking token not found.');
    }

    // Validate campaign status (case-insensitive)
    if (strtolower($assignment['status']) !== 'active') {
        respond(403, 'error', 'Campaign is not active.');
    }

    // Validate campaign date range
    $today = date('Y-m-d');

    $startDate = date(
        'Y-m-d',
        strtotime($assignment['start_date'])
    );

    $endDate = date(
        'Y-m-d',
        strtotime($assignment['end_date'])
    );

    if ($today < $startDate || $today > $endDate) {
        respond(403, 'error', 'Campaign is outside its active period.');
    }

    // Insert event only once per participant and event type
    // Duplicate events are safely ignored by MySQL
    $stmt = $pdo->prepare("
        INSERT IGNORE INTO campaign_events (
            campaign_participant_id,
            event_type
        )
        VALUES (?, ?)
    ");

    $stmt->execute([
        $assignment['assignment_id'],
        $eventType
    ]);

    if ($stmt->rowCount() === 1) {
        respond(
            200,
            'success',
            'Tracking event recorded successfully.',
            [
                'recorded' => true,
                'duplicate' => false
            ]
        );
    }

    respond(
        200,
        'success',
        'Tracking event already recorded.',
        [
            'recorded' => false,
            'duplicate' => true
        ]
    );

} catch (Throwable $e) {

    error_log(
        'Tracking API Error: ' . $e->getMessage()
    );

    respond(
        500,
        'error',
        'Internal server error.'
    );
}