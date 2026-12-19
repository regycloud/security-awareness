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

    $input = json_decode(
        file_get_contents('php://input'),
        true
    );

    if (!is_array($input)) {
        respond(400, 'error', 'Invalid JSON request.');
    }

    $campaignId = (int) ($input['campaign_id'] ?? 0);

    if ($campaignId <= 0) {
        respond(422, 'error', 'Invalid campaign ID.');
    }

    // Get campaign information
    $stmt = $pdo->prepare("
        SELECT
            id,
            campaign_name,
            status,
            start_date,
            end_date
        FROM campaigns
        WHERE id = ?
        LIMIT 1
    ");

    $stmt->execute([$campaignId]);

    $campaign = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$campaign) {
        respond(404, 'error', 'Campaign not found.');
    }

    // Get approved email configuration
    $stmt = $pdo->prepare("
        SELECT
            ces.id,
            ces.template_id,
            ces.subject_override,
            ces.approval_status,
            ces.approved_at,
            et.template_name,
            et.subject,
            et.status AS template_status
        FROM campaign_email_settings ces
        INNER JOIN email_templates et
            ON et.id = ces.template_id
        WHERE ces.campaign_id = ?
        LIMIT 1
    ");

    $stmt->execute([$campaignId]);

    $configuration = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$configuration) {
        respond(
            422,
            'error',
            'Campaign email configuration has not been created.'
        );
    }

    if ($configuration['approval_status'] !== 'approved') {
        respond(
            422,
            'error',
            'Email configuration must be approved before dry-run.'
        );
    }

    if ($configuration['template_status'] !== 'active') {
        respond(
            422,
            'error',
            'Email template is no longer active.'
        );
    }

    // Get assigned participant email addresses
    $stmt = $pdo->prepare("
        SELECT
            p.id,
            p.email
        FROM campaign_participants cp
        INNER JOIN participants p
            ON p.id = cp.participant_id
        WHERE cp.campaign_id = ?
        ORDER BY cp.id ASC
    ");

    $stmt->execute([$campaignId]);

    $recipients = $stmt->fetchAll(PDO::FETCH_ASSOC);

    $totalRecipients = count($recipients);

    if ($totalRecipients === 0) {
        respond(
            422,
            'error',
            'No participants assigned to this campaign.'
        );
    }

    if ($totalRecipients > 50) {
        respond(
            422,
            'error',
            'Campaign exceeds the maximum recipient limit of 50.'
        );
    }

    $validRecipients = 0;
    $invalidRecipients = 0;

    foreach ($recipients as $recipient) {

        $email = trim((string) ($recipient['email'] ?? ''));

        if (
            $email !== '' &&
            filter_var($email, FILTER_VALIDATE_EMAIL)
        ) {
            $validRecipients++;
        } else {
            $invalidRecipients++;
        }
    }

    $effectiveSubject =
        trim((string) ($configuration['subject_override'] ?? ''));

    if ($effectiveSubject === '') {
        $effectiveSubject = $configuration['subject'];
    }

    $checks = [
        [
            'name' => 'Campaign exists',
            'passed' => true
        ],
        [
            'name' => 'Email configuration exists',
            'passed' => true
        ],
        [
            'name' => 'Email configuration approved',
            'passed' => true
        ],
        [
            'name' => 'Email template active',
            'passed' => true
        ],
        [
            'name' => 'Recipient limit (maximum 50)',
            'passed' => $totalRecipients <= 50
        ],
        [
            'name' => 'Recipient email validation',
            'passed' => $invalidRecipients === 0
        ]
    ];

    $ready = (
        $totalRecipients > 0 &&
        $validRecipients === $totalRecipients &&
        $invalidRecipients === 0
    );

    respond(
        200,
        'success',
        'Dry-run completed successfully.',
        [
            'campaign' => [
                'id' => (int) $campaign['id'],
                'name' => $campaign['campaign_name'],
                'status' => $campaign['status'],
                'start_date' => $campaign['start_date'],
                'end_date' => $campaign['end_date']
            ],
            'email_configuration' => [
                'template_name' => $configuration['template_name'],
                'subject' => $effectiveSubject,
                'approval_status' => $configuration['approval_status'],
                'approved_at' => $configuration['approved_at']
            ],
            'recipient_summary' => [
                'total' => $totalRecipients,
                'valid' => $validRecipients,
                'invalid' => $invalidRecipients,
                'maximum_allowed' => 50
            ],
            'checks' => $checks,
            'ready_for_next_stage' => $ready,
            'email_sent' => false
        ]
    );

} catch (Throwable $e) {

    error_log(
        'Campaign Email Dry Run Error: ' . $e->getMessage()
    );

    respond(
        500,
        'error',
        'An internal server error occurred.'
    );
}