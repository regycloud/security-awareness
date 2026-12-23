<?php

header('Content-Type: application/json; charset=utf-8');

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../middleware/auth.php';
require_once __DIR__ . '/../config/mailer_service.php';

requireAdmin();

$adminId = (int) ($_SESSION['admin_id'] ?? 0);
$campaignId = 0;

const MAX_RECIPIENTS = 50;
const BATCH_SIZE = 5;
const APP_BASE_URL = 'https://pgas-internationals.com';

/*
|--------------------------------------------------------------------------
| JSON Response
|--------------------------------------------------------------------------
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

/*
|--------------------------------------------------------------------------
| Audit Log
|--------------------------------------------------------------------------
*/

function writeSendAudit(
    $pdo,
    $campaignId,
    $adminId,
    $eventType,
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
            )
            VALUES (?, ?, ?, ?, ?, ?)
        ");

        $stmt->execute([
            $campaignId,
            $adminId,
            $eventType,
            $eventStatus,
            $summary,
            json_encode($metadata, JSON_UNESCAPED_UNICODE)
        ]);

    } catch (Throwable $e) {
        error_log('Campaign send audit error: ' . $e->getMessage());
    }
}

/*
|--------------------------------------------------------------------------
| Email Body
|--------------------------------------------------------------------------
*/

function createSimulationEmailBody($html, $trackingUrl, $openTrackingUrl)
{
    $safeUrl = htmlspecialchars(
        $trackingUrl,
        ENT_QUOTES | ENT_SUBSTITUTE,
        'UTF-8'
    );

    $safeOpenUrl = htmlspecialchars(
        $openTrackingUrl,
        ENT_QUOTES | ENT_SUBSTITUTE,
        'UTF-8'
    );

    $pixel = '
        <img
            src="' . $safeOpenUrl . '"
            width="1"
            height="1"
            alt=""
            style="width:1px;height:1px;border:0;display:block;"
        >
    ';

    if (strpos($html, '{{SIMULATION_URL}}') !== false) {
        $html = str_replace(
            '{{SIMULATION_URL}}',
            $safeUrl,
            $html
        );
    } else {
        $cta = '
            <table width="100%" cellpadding="0" cellspacing="0"
                border="0" style="margin:25px 0;">
                <tr>
                    <td align="center">
                        <a href="' . $safeUrl . '"
                            style="
                                display:inline-block;
                                padding:14px 25px;
                                background-color:#2563eb;
                                color:#ffffff;
                                text-decoration:none;
                                font-size:14px;
                                font-weight:bold;
                                border-radius:6px;
                            ">
                            PEMBARUAN DATA PEKERJA
                        </a>
                    </td>
                </tr>
            </table>
        ';

        if (stripos($html, '</body>') !== false) {
            $html = preg_replace(
                '/<\/body>/i',
                $cta . '</body>',
                $html,
                1
            );
        } else {
            $html .= $cta;
        }
    }

    if (stripos($html, '</body>') !== false) {
        return preg_replace(
            '/<\/body>/i',
            $pixel . '</body>',
            $html,
            1
        );
    }

    return $html . $pixel;
}

function createPlainTextBody($bodyText, $trackingUrl)
{
    $body = trim((string) $bodyText);

    if ($body === '') {
        $body = 'Please review the security awareness information.';
    }

    return $body
        . "\n\nReview Security Awareness:\n"
        . $trackingUrl;
}

/*
|--------------------------------------------------------------------------
| Delivery Helpers
|--------------------------------------------------------------------------
*/

function getRemainingPending($pdo, $campaignId)
{
    $stmt = $pdo->prepare("
        SELECT COUNT(*)
        FROM campaign_email_deliveries
        WHERE campaign_id = ?
          AND delivery_status = 'pending'
    ");

    $stmt->execute([$campaignId]);

    return (int) $stmt->fetchColumn();
}

/*
|--------------------------------------------------------------------------
| Request Validation
|--------------------------------------------------------------------------
*/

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

    if (!$adminId) {
        respond(401, 'error', 'Invalid admin session.');
    }

    /*
    |--------------------------------------------------------------------------
    | 1. Validate Campaign
    |--------------------------------------------------------------------------
    */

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

    if ($campaign['status'] !== 'active') {
        respond(422, 'error', 'Campaign must be active before sending.');
    }

    if (
        empty($campaign['start_date']) ||
        empty($campaign['end_date'])
    ) {
        respond(422, 'error', 'Campaign dates must be configured.');
    }

    $stmt = $pdo->prepare("
        SELECT
            NOW() >= start_date
            AND NOW() <= end_date
        FROM campaigns
        WHERE id = ?
    ");

    $stmt->execute([$campaignId]);

    if (!(bool) $stmt->fetchColumn()) {
        respond(
            422,
            'error',
            'Campaign is outside its scheduled period.'
        );
    }

    /*
    |--------------------------------------------------------------------------
    | 2. Validate Email Configuration
    |--------------------------------------------------------------------------
    */

    $stmt = $pdo->prepare("
        SELECT
            ces.template_id,
            ces.subject_override,
            ces.approval_status,
            et.template_name,
            et.subject,
            et.body_html,
            et.body_text,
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
        respond(422, 'error', 'Email configuration not found.');
    }

    if ($configuration['approval_status'] !== 'approved') {
        respond(422, 'error', 'Email configuration is not approved.');
    }

    if ($configuration['template_status'] !== 'active') {
        respond(422, 'error', 'Email template is not active.');
    }

    $subject = trim(
        (string) ($configuration['subject_override'] ?? '')
    );

    if ($subject === '') {
        $subject = trim($configuration['subject']);
    }

    if ($subject === '' || preg_match('/[\r\n]/', $subject)) {
        respond(422, 'error', 'Invalid email subject.');
    }

    $templateHtml = trim($configuration['body_html']);

    if ($templateHtml === '') {
        respond(422, 'error', 'Email template body is empty.');
    }

    /*
    |--------------------------------------------------------------------------
    | 3. Validate Recipients
    |--------------------------------------------------------------------------
    */

    $stmt = $pdo->prepare("
        SELECT
            cp.id AS assignment_id,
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
        respond(422, 'error', 'No participants assigned.');
    }

    if ($totalRecipients > MAX_RECIPIENTS) {
        respond(
            422,
            'error',
            'Campaign exceeds the maximum recipient limit.'
        );
    }

    foreach ($recipients as $recipient) {

        $email = trim((string) ($recipient['email'] ?? ''));

        if (
            $email === '' ||
            !filter_var($email, FILTER_VALIDATE_EMAIL)
        ) {
            respond(
                422,
                'error',
                'One or more recipient email addresses are invalid.'
            );
        }
    }

    /*
    |--------------------------------------------------------------------------
    | 4. Initialize Delivery Records
    |--------------------------------------------------------------------------
    */

    $pdo->beginTransaction();

    $insertDelivery = $pdo->prepare("
        INSERT IGNORE INTO campaign_email_deliveries (
            campaign_id,
            campaign_participant_id,
            delivery_status,
            attempt_count
        )
        VALUES (?, ?, 'pending', 0)
    ");

    foreach ($recipients as $recipient) {
        $insertDelivery->execute([
            $campaignId,
            $recipient['assignment_id']
        ]);
    }

    /*
    |--------------------------------------------------------------------------
    | 5. Claim Next Batch
    |--------------------------------------------------------------------------
    */

    $stmt = $pdo->prepare("
        SELECT
            d.id AS delivery_id,
            d.campaign_participant_id AS assignment_id,
            d.attempt_count,
            p.email
        FROM campaign_email_deliveries d
        INNER JOIN campaign_participants cp
            ON cp.id = d.campaign_participant_id
        INNER JOIN participants p
            ON p.id = cp.participant_id
        WHERE d.campaign_id = ?
          AND d.delivery_status = 'pending'
        ORDER BY d.id ASC
        LIMIT " . BATCH_SIZE . "
        FOR UPDATE
    ");

    $stmt->execute([$campaignId]);

    $batch = $stmt->fetchAll(PDO::FETCH_ASSOC);

    if (empty($batch)) {

        $pdo->commit();

        $remaining = getRemainingPending($pdo, $campaignId);

        respond(
            200,
            'success',
            'No pending deliveries remain.',
            [
                'campaign_id' => $campaignId,
                'processed' => 0,
                'sent' => 0,
                'failed' => 0,
                'remaining_pending' => $remaining,
                'has_more' => false
            ]
        );
    }

    $updateDelivery = $pdo->prepare("
        UPDATE campaign_email_deliveries
        SET
            delivery_status = 'processing',
            attempt_count = attempt_count + 1,
            error_message = NULL
        WHERE id = ?
          AND delivery_status = 'pending'
    ");

    $insertAttempt = $pdo->prepare("
        INSERT INTO campaign_email_delivery_attempts (
            delivery_id,
            attempt_no,
            delivery_status,
            tracking_token_hash
        )
        VALUES (?, ?, 'processing', ?)
    ");

    $claimedBatch = [];

    foreach ($batch as $item) {

        $rawToken = bin2hex(random_bytes(32));
        $tokenHash = hash('sha256', $rawToken);

        $attemptNo = (int) $item['attempt_count'] + 1;

        $updateDelivery->execute([
            $item['delivery_id']
        ]);

        if ($updateDelivery->rowCount() !== 1) {
            continue;
        }

        $insertAttempt->execute([
            $item['delivery_id'],
            $attemptNo,
            $tokenHash
        ]);

        $attemptId = (int) $pdo->lastInsertId();

        $item['attempt_id'] = $attemptId;
        $item['attempt_no'] = $attemptNo;
        $item['tracking_token'] = $rawToken;

        $claimedBatch[] = $item;
    }

    $pdo->commit();

    /*
    |--------------------------------------------------------------------------
    | 6. Prepare Status Updates
    |--------------------------------------------------------------------------
    */

    $updateAttemptSent = $pdo->prepare("
        UPDATE campaign_email_delivery_attempts
        SET
            delivery_status = 'sent',
            message_id = ?,
            sent_at = NOW(),
            error_message = NULL
        WHERE id = ?
          AND delivery_status = 'processing'
    ");

    $updateAttemptFailed = $pdo->prepare("
        UPDATE campaign_email_delivery_attempts
        SET
            delivery_status = 'failed',
            error_message = ?
        WHERE id = ?
          AND delivery_status = 'processing'
    ");

    $updateDeliverySent = $pdo->prepare("
        UPDATE campaign_email_deliveries
        SET
            delivery_status = 'sent',
            message_id = ?,
            sent_at = NOW(),
            error_message = NULL
        WHERE id = ?
          AND delivery_status = 'processing'
    ");

    $updateDeliveryFailed = $pdo->prepare("
        UPDATE campaign_email_deliveries
        SET
            delivery_status = 'failed',
            error_message = ?
        WHERE id = ?
          AND delivery_status = 'processing'
    ");

    /*
    |--------------------------------------------------------------------------
    | 7. Send Email Batch
    |--------------------------------------------------------------------------
    */

    $sentCount = 0;
    $failedCount = 0;

    foreach ($claimedBatch as $item) {

        try {

            $trackingUrl = APP_BASE_URL
    . '/simulation/email?token='
    . rawurlencode($item['tracking_token']);

$openTrackingUrl = APP_BASE_URL
    . '/api/tracking/open.php?token='
    . rawurlencode($item['tracking_token']);

            $mail = createMailer();

            $mail->addAddress($item['email']);

            $mail->isHTML(true);
            $mail->Subject = $subject;

            $mail->Body = createSimulationEmailBody(
    $templateHtml,
    $trackingUrl,
    $openTrackingUrl
);

            $mail->AltBody = createPlainTextBody(
                $configuration['body_text'] ?? '',
                $trackingUrl
            );

            $mail->send();

            $messageId = $mail->getLastMessageID();

            $updateAttemptSent->execute([
                $messageId ?: null,
                $item['attempt_id']
            ]);

            $updateDeliverySent->execute([
                $messageId ?: null,
                $item['delivery_id']
            ]);

            if (
                $updateAttemptSent->rowCount() === 1 &&
                $updateDeliverySent->rowCount() === 1
            ) {
                $sentCount++;
            } else {
                throw new RuntimeException(
                    'Failed to update successful delivery status.'
                );
            }

        } catch (Throwable $e) {

            error_log(
                'Campaign email delivery error: ' . $e->getMessage()
            );

            $failureMessage = 'Delivery failed. Manual review required.';

            try {

                $updateAttemptFailed->execute([
                    $failureMessage,
                    $item['attempt_id']
                ]);

                $updateDeliveryFailed->execute([
                    $failureMessage,
                    $item['delivery_id']
                ]);

            } catch (Throwable $dbError) {

                error_log(
                    'Campaign delivery status update error: '
                    . $dbError->getMessage()
                );
            }

            $failedCount++;
        }
    }

    /*
    |--------------------------------------------------------------------------
    | 8. Audit Log
    |--------------------------------------------------------------------------
    */

    $processedCount = $sentCount + $failedCount;

    $remaining = getRemainingPending($pdo, $campaignId);
    $hasMore = $remaining > 0;

    writeSendAudit(
        $pdo,
        $campaignId,
        $adminId,
        'send_started',
        'success',
        'Campaign email batch processed.',
        [
            'processed' => $processedCount,
            'sent' => $sentCount,
            'failed' => $failedCount,
            'remaining_pending' => $remaining,
            'batch_size' => BATCH_SIZE
        ]
    );

    if ($failedCount > 0) {

        writeSendAudit(
            $pdo,
            $campaignId,
            $adminId,
            'send_failed',
            'failed',
            'One or more campaign emails failed.',
            [
                'sent' => $sentCount,
                'failed' => $failedCount
            ]
        );

    } elseif (!$hasMore) {

        writeSendAudit(
            $pdo,
            $campaignId,
            $adminId,
            'send_completed',
            'success',
            'Campaign email delivery completed.',
            [
                'sent' => $sentCount,
                'failed' => $failedCount
            ]
        );
    }

    respond(
        200,
        'success',
        'Campaign email batch processed.',
        [
            'campaign_id' => $campaignId,
            'processed' => $processedCount,
            'sent' => $sentCount,
            'failed' => $failedCount,
            'remaining_pending' => $remaining,
            'has_more' => $hasMore
        ]
    );

} catch (Throwable $e) {

    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }

    error_log(
        'Campaign Email Send API Error: ' . $e->getMessage()
    );

    writeSendAudit(
        $pdo,
        $campaignId,
        $adminId,
        'send_failed',
        'failed',
        'Campaign email processing encountered an internal error.',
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