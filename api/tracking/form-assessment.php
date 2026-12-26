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
    $assessment = $input['assessment'] ?? null;

    if (
        !is_string($token) ||
        !preg_match('/^[a-f0-9]{64}$/', $token)
    ) {
        respond(400, 'error', 'Invalid tracking token.');
    }

    if (!is_array($assessment)) {
        respond(400, 'error', 'Invalid assessment data.');
    }

    /*
    |--------------------------------------------------------------------------
    | 1. Validate assessment fields
    |--------------------------------------------------------------------------
    */

    $fieldNames = [
        'name_filled',
        'employee_id_filled',
        'email_filled',
        'phone_filled',
        'employment_status_filled',
        'position_filled',
        'department_filled'
    ];

    foreach ($fieldNames as $field) {
        if (!isset($assessment[$field]) ||
            !is_bool($assessment[$field])) {
            respond(400, 'error', 'Invalid field assessment.');
        }
    }

    foreach (['email_format_valid', 'phone_format_valid'] as $field) {
        if (
            !array_key_exists($field, $assessment) ||
            !is_bool($assessment[$field]) &&
            $assessment[$field] !== null
        ) {
            respond(400, 'error', 'Invalid format assessment.');
        }
    }

    /*
    |--------------------------------------------------------------------------
    | 2. Find delivery attempt
    |--------------------------------------------------------------------------
    */

    $tokenHash = hash('sha256', $token);

    $stmt = $pdo->prepare("
        SELECT
            dea.id AS attempt_id,
            dea.delivery_status AS attempt_status,
            d.campaign_participant_id AS assignment_id,
            c.status AS campaign_status,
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
    | 3. Validate delivery and campaign
    |--------------------------------------------------------------------------
    */

    if ($assignment['attempt_status'] !== 'sent') {
        respond(403, 'error', 'Email delivery is not valid.');
    }

    if (strtolower($assignment['campaign_status']) !== 'active') {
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
        respond(403, 'error', 'Campaign is outside its active period.');
    }

    /*
    |--------------------------------------------------------------------------
    | 4. Prepare assessment metadata
    |--------------------------------------------------------------------------
    */

    $values = [];

    foreach ($fieldNames as $field) {
        $values[$field] = $assessment[$field] ? 1 : 0;
    }

    $emailValid = $assessment['email_format_valid'];
    $phoneValid = $assessment['phone_format_valid'];

    $emailValid = $emailValid === null
        ? null
        : (int) $emailValid;

    $phoneValid = $phoneValid === null
        ? null
        : (int) $phoneValid;

    /*
    |--------------------------------------------------------------------------
    | 5. Save assessment
    |--------------------------------------------------------------------------
    */

    $pdo->beginTransaction();

    $stmt = $pdo->prepare("
        INSERT INTO campaign_form_assessments (
            campaign_participant_id,
            delivery_attempt_id,
            name_filled,
            employee_id_filled,
            email_filled,
            phone_filled,
            employment_status_filled,
            position_filled,
            department_filled,
            email_format_valid,
            phone_format_valid,
            form_submitted,
            submitted_at
        )
        VALUES (
            ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, NOW()
        )
        ON DUPLICATE KEY UPDATE
            name_filled = VALUES(name_filled),
            employee_id_filled = VALUES(employee_id_filled),
            email_filled = VALUES(email_filled),
            phone_filled = VALUES(phone_filled),
            employment_status_filled = VALUES(employment_status_filled),
            position_filled = VALUES(position_filled),
            department_filled = VALUES(department_filled),
            email_format_valid = VALUES(email_format_valid),
            phone_format_valid = VALUES(phone_format_valid),
            form_submitted = 1,
            submitted_at = NOW()
    ");

    $stmt->execute([
        $assignment['assignment_id'],
        $assignment['attempt_id'],
        $values['name_filled'],
        $values['employee_id_filled'],
        $values['email_filled'],
        $values['phone_filled'],
        $values['employment_status_filled'],
        $values['position_filled'],
        $values['department_filled'],
        $emailValid,
        $phoneValid
    ]);

    /*
    |--------------------------------------------------------------------------
    | 6. Record campaign event
    |--------------------------------------------------------------------------
    */

    $stmt = $pdo->prepare("
        INSERT IGNORE INTO campaign_events (
            campaign_participant_id,
            delivery_attempt_id,
            event_type
        )
        VALUES (?, ?, 'form_demo_interacted')
    ");

    $stmt->execute([
        $assignment['assignment_id'],
        $assignment['attempt_id']
    ]);

    $pdo->commit();

    /*
    |--------------------------------------------------------------------------
    | 7. Return assessment summary
    |--------------------------------------------------------------------------
    */

    $fieldsCompleted = array_sum($values);

    respond(
        200,
        'success',
        'Form assessment recorded successfully.',
        [
            'attempt_id' => (int) $assignment['attempt_id'],
            'fields_completed' => $fieldsCompleted,
            'total_fields' => 7,
            'form_submitted' => true
        ]
    );

} catch (Throwable $e) {

    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }

    error_log(
        'Form Assessment API Error: ' . $e->getMessage()
    );

    respond(
        500,
        'error',
        'Internal server error.'
    );
}