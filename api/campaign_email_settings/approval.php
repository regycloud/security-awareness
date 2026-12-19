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

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');

    respond(405, [
        'status' => 'error',
        'message' => 'Method not allowed.'
    ]);
}

try {

    $data = getJsonInput();

    $campaignId = (int) ($data['campaign_id'] ?? 0);
    $action = strtolower(trim($data['action'] ?? ''));
    $reason = trim($data['rejection_reason'] ?? '');

    if (!$campaignId) {
        respond(422, [
            'status' => 'error',
            'message' => 'Campaign ID is required.'
        ]);
    }

    if (!in_array($action, ['approve', 'reject'], true)) {
        respond(422, [
            'status' => 'error',
            'message' => 'Invalid approval action.'
        ]);
    }

    if ($action === 'reject' && $reason === '') {
        respond(422, [
            'status' => 'error',
            'message' => 'Rejection reason is required.'
        ]);
    }

    if (strlen($reason) > 5000) {
        respond(422, [
            'status' => 'error',
            'message' => 'Rejection reason is too long.'
        ]);
    }

    $adminId = (int) ($_SESSION['admin_id'] ?? 0);

    if (!$adminId) {
        respond(401, [
            'status' => 'error',
            'message' => 'Admin session is invalid.'
        ]);
    }

    $pdo->beginTransaction();

    // Lock configuration during approval
    $stmt = $pdo->prepare("
        SELECT
            ces.id,
            ces.approval_status,
            et.status AS template_status
        FROM campaign_email_settings ces
        INNER JOIN email_templates et
            ON et.id = ces.template_id
        WHERE ces.campaign_id = ?
        FOR UPDATE
    ");

    $stmt->execute([$campaignId]);

    $configuration = $stmt->fetch();

    if (!$configuration) {
        $pdo->rollBack();

        respond(404, [
            'status' => 'error',
            'message' => 'Campaign email configuration not found.'
        ]);
    }

    if ($configuration['approval_status'] !== 'pending') {
        $pdo->rollBack();

        respond(409, [
            'status' => 'error',
            'message' => 'Only pending configurations can be reviewed.'
        ]);
    }

    if ($action === 'approve') {

        if ($configuration['template_status'] !== 'active') {
            $pdo->rollBack();

            respond(422, [
                'status' => 'error',
                'message' => 'Only active email templates can be approved.'
            ]);
        }

        $stmt = $pdo->prepare("
            UPDATE campaign_email_settings
            SET
                approval_status = 'approved',
                approved_at = NOW(),
                approved_by = ?,
                rejection_reason = NULL
            WHERE campaign_id = ?
        ");

        $stmt->execute([
            $adminId,
            $campaignId
        ]);

        $message = 'Campaign email configuration approved successfully.';

    } else {

        $stmt = $pdo->prepare("
            UPDATE campaign_email_settings
            SET
                approval_status = 'rejected',
                approved_at = NULL,
                approved_by = ?,
                rejection_reason = ?
            WHERE campaign_id = ?
        ");

        $stmt->execute([
            $adminId,
            $reason,
            $campaignId
        ]);

        $message = 'Campaign email configuration rejected.';
    }

    $pdo->commit();

    respond(200, [
        'status' => 'success',
        'message' => $message,
        'data' => [
            'campaign_id' => $campaignId,
            'approval_status' => $action === 'approve'
                ? 'approved'
                : 'rejected'
        ]
    ]);

} catch (Throwable $e) {

    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }

    error_log('Campaign email approval API error: ' . $e->getMessage());

    respond(500, [
        'status' => 'error',
        'message' => 'An internal server error occurred.'
    ]);
}