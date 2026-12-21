<?php

header('Content-Type: application/json; charset=utf-8');

require_once __DIR__ . '/../config/database.php';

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

    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        header('Allow: POST');
        respond(405, 'error', 'Method not allowed.');
    }

    $input = json_decode(file_get_contents('php://input'), true);

    if (!is_array($input)) {
        respond(400, 'error', 'Invalid JSON request.');
    }

    $token = $input['token'] ?? '';
    $eventType = $input['event_type'] ?? '';

    if (
        !is_string($token) ||
        !preg_match('/^[a-f0-9]{64}$/', $token)
    ) {
        respond(400, 'error', 'Invalid tracking token.');
    }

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

    $tokenHash = hash('sha256', $token);

    /*
    |--------------------------------------------------------------------------
    | 1. Find token in delivery attempts
    |--------------------------------------------------------------------------
    */

    $stmt = $pdo->prepare("
        SELECT
            dea.id AS attempt_id,
            d.campaign_participant_id AS assignment_id,
            c.status,
            c.start_date,
            c.end_date
        FROM campaign_email_delivery_attempts dea
        INNER JOIN campaign_email_deliveries d
            ON d.id = dea.delivery_id
        INNER JOIN campaigns c
            ON c.id = d.campaign_id
        WHERE dea.tracking_token_hash = ?
        LIMIT 1
    ");

    $stmt->execute([$tokenHash]);

    $assignment = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$assignment) {
        respond(404, 'error', 'Tracking token not found.');
    }

    /*
    |--------------------------------------------------------------------------
    | 2. Validate campaign status
    |--------------------------------------------------------------------------
    */

    if (strtolower($assignment['status']) !== 'active') {
        respond(403, 'error', 'Campaign is not active.');
    }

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
        respond(
            403,
            'error',
            'Campaign is outside its active period.'
        );
    }

    /*
    |--------------------------------------------------------------------------
    | 3. Record event for this specific attempt
    |--------------------------------------------------------------------------
    */

    $stmt = $pdo->prepare("
        INSERT IGNORE INTO campaign_events (
            campaign_participant_id,
            delivery_attempt_id,
            event_type
        )
        VALUES (?, ?, ?)
    ");

    $stmt->execute([
        $assignment['assignment_id'],
        $assignment['attempt_id'],
        $eventType
    ]);

    if ($stmt->rowCount() === 1) {

        respond(
            200,
            'success',
            'Tracking event recorded successfully.',
            [
                'recorded' => true,
                'duplicate' => false,
                'attempt_id' => (int) $assignment['attempt_id']
            ]
        );
    }

    respond(
        200,
        'success',
        'Tracking event already recorded.',
        [
            'recorded' => false,
            'duplicate' => true,
            'attempt_id' => (int) $assignment['attempt_id']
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
