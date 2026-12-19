<?php

header('Content-Type: application/json; charset=utf-8');

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../middleware/auth.php';

requireAdmin();

function respond($status, $data)
{
    http_response_code($status);
    echo json_encode($data);
    exit;
}

function getJsonInput()
{
    $input = json_decode(file_get_contents('php://input'), true);
    return is_array($input) ? $input : [];
}

$method = $_SERVER['REQUEST_METHOD'];

try {

    // GET: Retrieve campaign email configuration
    if ($method === 'GET') {

        $campaignId = (int) ($_GET['campaign_id'] ?? 0);

        if (!$campaignId) {
            respond(422, [
                'status' => 'error',
                'message' => 'Campaign ID is required.'
            ]);
        }

        $stmt = $pdo->prepare("
            SELECT
                ces.id,
                ces.campaign_id,
                ces.template_id,
                ces.subject_override,
                ces.approval_status,
                ces.approved_at,
                ces.approved_by,
                ces.rejection_reason,
                et.template_name,
                et.subject AS template_subject,
                et.body_html,
                et.status AS template_status
            FROM campaign_email_settings ces
            INNER JOIN email_templates et
                ON et.id = ces.template_id
            WHERE ces.campaign_id = ?
            LIMIT 1
        ");

        $stmt->execute([$campaignId]);

        $configuration = $stmt->fetch();

        respond(200, [
            'status' => 'success',
            'data' => $configuration ?: null
        ]);
    }

    // POST: Create or update campaign email configuration
    if ($method === 'POST') {

        $data = getJsonInput();

        $campaignId = (int) ($data['campaign_id'] ?? 0);
        $templateId = (int) ($data['template_id'] ?? 0);
        $subjectOverride = trim($data['subject_override'] ?? '');

        if (!$campaignId || !$templateId) {
            respond(422, [
                'status' => 'error',
                'message' => 'Campaign and email template are required.'
            ]);
        }

        if (strlen($subjectOverride) > 255) {
            respond(422, [
                'status' => 'error',
                'message' => 'Email subject cannot exceed 255 characters.'
            ]);
        }

        // Check campaign
        $stmt = $pdo->prepare("
            SELECT id
            FROM campaigns
            WHERE id = ?
        ");

        $stmt->execute([$campaignId]);

        if (!$stmt->fetch()) {
            respond(404, [
                'status' => 'error',
                'message' => 'Campaign not found.'
            ]);
        }

        // Check template
        $stmt = $pdo->prepare("
            SELECT id, status
            FROM email_templates
            WHERE id = ?
        ");

        $stmt->execute([$templateId]);

        $template = $stmt->fetch();

        if (!$template) {
            respond(404, [
                'status' => 'error',
                'message' => 'Email template not found.'
            ]);
        }

        if ($template['status'] !== 'active') {
            respond(422, [
                'status' => 'error',
                'message' => 'Only active email templates can be assigned.'
            ]);
        }

        // Create or update configuration.
        // Any modification resets approval to pending.
        $stmt = $pdo->prepare("
            INSERT INTO campaign_email_settings (
                campaign_id,
                template_id,
                subject_override,
                approval_status,
                approved_at,
                approved_by,
                rejection_reason
            )
            VALUES (?, ?, ?, 'pending', NULL, NULL, NULL)
            ON DUPLICATE KEY UPDATE
                template_id = VALUES(template_id),
                subject_override = VALUES(subject_override),
                approval_status = 'pending',
                approved_at = NULL,
                approved_by = NULL,
                rejection_reason = NULL
        ");

        $stmt->execute([
            $campaignId,
            $templateId,
            $subjectOverride !== '' ? $subjectOverride : null
        ]);

        respond(200, [
            'status' => 'success',
            'message' => 'Campaign email configuration saved successfully.',
            'data' => [
                'campaign_id' => $campaignId,
                'template_id' => $templateId,
                'subject_override' => $subjectOverride,
                'approval_status' => 'pending',
                'approved_at' => null,
                'approved_by' => null,
                'rejection_reason' => null
            ]
        ]);
    }

    header('Allow: GET, POST');

    respond(405, [
        'status' => 'error',
        'message' => 'Method not allowed.'
    ]);

} catch (Throwable $e) {

    error_log('Campaign email settings API error: ' . $e->getMessage());

    respond(500, [
        'status' => 'error',
        'message' => 'An internal server error occurred.'
    ]);
}