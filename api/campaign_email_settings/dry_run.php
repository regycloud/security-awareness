<?php

header('Content-Type: application/json; charset=utf-8');

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../middleware/auth.php';

requireAdmin();

$campaignId = null;
$adminId = $_SESSION['admin_id'] ?? null;

/**
 * Write campaign email audit log.
 */
function writeDryRunAudit(
    $pdo,
    $campaignId,
    $adminId,
    $eventStatus,
    $summary,
    $metadata = []
) {
    try {
        $stmt = $pdo->prepare("
            INSERT INTO campaign_email_audit_logs (
                campaign_id,
                admin_id,
                event_type,
                event_status,
                event_summary,
                event_metadata
            ) VALUES (
                :campaign_id,
                :admin_id,
                'dry_run',
                :event_status,
                :event_summary,
                :event_metadata
            )
        ");

        $stmt->execute([
            ':campaign_id' => $campaignId,
            ':admin_id' => $adminId,
            ':event_status' => $eventStatus,
            ':event_summary' => $summary,
            ':event_metadata' => json_encode(
                $metadata,
                JSON_UNESCAPED_UNICODE
            )
        ]);

    } catch (Throwable $e) {
        error_log(
            'Campaign Email Audit Log Error: ' . $e->getMessage()
        );
    }
}

/**
 * JSON response helper.
 */
function respond(
    $statusCode,
    $status,
    $message,
    $data = null,
    $auditStatus = null,
    $auditMetadata = []
) {
    global $pdo, $campaignId, $adminId;

    if ($auditStatus !== null) {
        writeDryRunAudit(
            $pdo,
            $campaignId,
            $adminId,
            $auditStatus,
            $message,
            $auditMetadata
        );
    }

    http_response_code($statusCode);

    echo json_encode([
        'status' => $status,
        'message' => $message,
        'data' => $data
    ]);

    exit;
}

// Only allow POST
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');

    respond(
        405,
        'error',
        'Method not allowed.'
    );
}

try {

    $input = json_decode(
        file_get_contents('php://input'),
        true
    );

    if (!is_array($input)) {
        respond(
            400,
            'error',
            'Invalid JSON request.',
            null,
            'failed'
        );
    }

    $campaignId = (int) ($input['campaign_id'] ?? 0);

    if ($campaignId <= 0) {
        respond(
            422,
            'error',
            'Invalid campaign ID.',
            null,
            'failed'
        );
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
        respond(
            404,
            'error',
            'Campaign not found.',
            null,
            'blocked'
        );
    }

    // Get email configuration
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
            'Campaign email configuration has not been created.',
            null,
            'blocked'
        );
    }

    if ($configuration['approval_status'] !== 'approved') {
        respond(
            422,
            'error',
            'Email configuration must be approved before dry-run.',
            null,
            'blocked'
        );
    }

    if ($configuration['template_status'] !== 'active') {
        respond(
            422,
            'error',
            'Email template is no longer active.',
            null,
            'blocked'
        );
    }

    // Get assigned participants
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
            'No participants assigned to this campaign.',
            null,
            'blocked',
            [
                'total_recipients' => 0
            ]
        );
    }

    if ($totalRecipients > 50) {
        respond(
            422,
            'error',
            'Campaign exceeds the maximum recipient limit of 50.',
            null,
            'blocked',
            [
                'total_recipients' => $totalRecipients,
                'maximum_allowed' => 50
            ]
        );
    }

    // Validate recipient email addresses
    $validRecipients = 0;
    $invalidRecipients = 0;

    foreach ($recipients as $recipient) {

        $email = trim(
            (string) ($recipient['email'] ?? '')
        );

        if (
            $email !== '' &&
            filter_var($email, FILTER_VALIDATE_EMAIL)
        ) {
            $validRecipients++;
        } else {
            $invalidRecipients++;
        }
    }

    // Effective email subject
    $effectiveSubject = trim(
        (string) ($configuration['subject_override'] ?? '')
    );

    if ($effectiveSubject === '') {
        $effectiveSubject = $configuration['subject'];
    }

    // Validation checks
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
        $invalidRecipients === 0 &&
        $totalRecipients <= 50
    );

    // Audit metadata - no personal recipient information
    $auditMetadata = [
        'total_recipients' => $totalRecipients,
        'valid_recipients' => $validRecipients,
        'invalid_recipients' => $invalidRecipients,
        'maximum_allowed' => 50,
        'ready_for_next_stage' => $ready,
        'email_sent' => false
    ];

    writeDryRunAudit(
        $pdo,
        $campaignId,
        $adminId,
        $ready ? 'success' : 'blocked',
        $ready
            ? 'Dry-run completed successfully.'
            : 'Dry-run completed but validation requirements were not met.',
        $auditMetadata
    );

    // Response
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

    writeDryRunAudit(
        $pdo,
        $campaignId,
        $adminId,
        'failed',
        'An internal error occurred during dry-run.',
        [
            'error' => 'Internal server error'
        ]
    );

    respond(
        500,
        'error',
        'An internal server error occurred.'
    );
}