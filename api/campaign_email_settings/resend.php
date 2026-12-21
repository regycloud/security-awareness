<?php

header('Content-Type: application/json; charset=utf-8');

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../middleware/auth.php';
require_once __DIR__ . '/../config/mailer_service.php';

requireAdmin();

$adminId = (int) ($_SESSION['admin_id'] ?? 0);
$campaignId = 0;

const RESEND_MAX_RECIPIENTS = 50;
const RESEND_BATCH_SIZE = 5;
const RESEND_APP_BASE_URL = 'https://pgas-internationals.com';

/*
|--------------------------------------------------------------------------
| JSON Response
|--------------------------------------------------------------------------
*/

function resendRespond($statusCode, $status, $message, $data = null)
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

function writeResendAudit(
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
        error_log('Campaign resend audit error: ' . $e->getMessage());
    }
}

/*
|--------------------------------------------------------------------------
| Email Helpers
|--------------------------------------------------------------------------
*/

function createResendEmailBody($html, $trackingUrl)
{
    $safeUrl = htmlspecialchars(
        $trackingUrl,
        ENT_QUOTES | ENT_SUBSTITUTE,
        'UTF-8'
    );

    if (strpos($html, '{{SIMULATION_URL}}') !== false) {
        return str_replace(
            '{{SIMULATION_URL}}',
            $safeUrl,
            $html
        );
    }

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
        return preg_replace(
            '/<\/body>/i',
            $cta . '</body>',
            $html,
            1
        );
    }

    return $html . $cta;
}

function createResendPlainTextBody($bodyText, $trackingUrl)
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
| Process Resend Batch
|--------------------------------------------------------------------------
*/

function processResendBatch(
    $pdo,
    $jobId,
    $campaignId,
    $adminId,
    $subject,
    $templateHtml,
    $bodyText
) {
    /*
    |--------------------------------------------------------------------------
    | 1. Claim Pending Items
    |--------------------------------------------------------------------------
    */

    $pdo->beginTransaction();

    $stmt = $pdo->prepare("
        SELECT
            ji.id AS item_id,
            ji.delivery_id,
            d.campaign_participant_id AS assignment_id,
            d.attempt_count,
            p.email
        FROM campaign_email_resend_job_items ji
        INNER JOIN campaign_email_deliveries d
            ON d.id = ji.delivery_id
        INNER JOIN campaign_participants cp
            ON cp.id = d.campaign_participant_id
        INNER JOIN participants p
            ON p.id = cp.participant_id
        WHERE ji.job_id = ?
          AND ji.item_status = 'pending'
          AND d.delivery_status IN ('sent', 'failed')
        ORDER BY ji.id ASC
        LIMIT " . RESEND_BATCH_SIZE . "
        FOR UPDATE
    ");

    $stmt->execute([$jobId]);

    $batch = $stmt->fetchAll(PDO::FETCH_ASSOC);

    $claimedBatch = [];

    $updateDelivery = $pdo->prepare("
        UPDATE campaign_email_deliveries
        SET
            delivery_status = 'processing',
            attempt_count = attempt_count + 1,
            error_message = NULL
        WHERE id = ?
          AND delivery_status IN ('sent', 'failed')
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

    $updateItem = $pdo->prepare("
        UPDATE campaign_email_resend_job_items
        SET
            item_status = 'processing'
        WHERE id = ?
          AND item_status = 'pending'
    ");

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

        $updateItem->execute([
            $item['item_id']
        ]);

        if ($updateItem->rowCount() !== 1) {
            throw new RuntimeException(
                'Failed to claim resend job item.'
            );
        }

        $updateItemAttempt = $pdo->prepare("
            UPDATE campaign_email_resend_job_items
            SET attempt_id = ?
            WHERE id = ?
        ");

        $updateItemAttempt->execute([
            $attemptId,
            $item['item_id']
        ]);

        $item['attempt_id'] = $attemptId;
        $item['attempt_no'] = $attemptNo;
        $item['tracking_token'] = $rawToken;

        $claimedBatch[] = $item;
    }

    $pdo->commit();

    /*
    |--------------------------------------------------------------------------
    | 2. Prepare Status Statements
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

    $updateItemSent = $pdo->prepare("
        UPDATE campaign_email_resend_job_items
        SET
            item_status = 'sent',
            processed_at = NOW(),
            error_message = NULL
        WHERE id = ?
          AND item_status = 'processing'
    ");

    $updateItemFailed = $pdo->prepare("
        UPDATE campaign_email_resend_job_items
        SET
            item_status = 'failed',
            processed_at = NOW(),
            error_message = ?
        WHERE id = ?
          AND item_status = 'processing'
    ");

    $updateAttemptUnknown = $pdo->prepare("
    UPDATE campaign_email_delivery_attempts
    SET
        delivery_status = 'unknown',
        error_message = ?
    WHERE id = ?
      AND delivery_status = 'processing'
");

$updateDeliveryUnknown = $pdo->prepare("
    UPDATE campaign_email_deliveries
    SET
        delivery_status = 'unknown',
        error_message = ?
    WHERE id = ?
      AND delivery_status = 'processing'
");

$updateItemUnknown = $pdo->prepare("
    UPDATE campaign_email_resend_job_items
    SET
        item_status = 'unknown',
        processed_at = NOW(),
        error_message = ?
    WHERE id = ?
      AND item_status = 'processing'
");

    /*
    |--------------------------------------------------------------------------
    | 3. Send Emails
    |--------------------------------------------------------------------------
    */

    $sentCount = 0;
$failedCount = 0;
$unknownCount = 0;

    foreach ($claimedBatch as $item) {

        $trackingUrl = RESEND_APP_BASE_URL
            . '/simulation/email?token='
            . rawurlencode($item['tracking_token']);

        $mailAccepted = false;

        try {

            $mail = createMailer();

            $mail->addAddress($item['email']);

            $mail->isHTML(true);
            $mail->Subject = $subject;

            $mail->Body = createResendEmailBody(
                $templateHtml,
                $trackingUrl
            );

            $mail->AltBody = createResendPlainTextBody(
                $bodyText,
                $trackingUrl
            );

            $mail->send();

            $mailAccepted = true;

            $messageId = $mail->getLastMessageID();

            /*
             * Persist successful delivery atomically.
             */

            $pdo->beginTransaction();

            $updateAttemptSent->execute([
                $messageId ?: null,
                $item['attempt_id']
            ]);

            $updateDeliverySent->execute([
                $messageId ?: null,
                $item['delivery_id']
            ]);

            $updateItemSent->execute([
                $item['item_id']
            ]);

            if (
                $updateAttemptSent->rowCount() !== 1 ||
                $updateDeliverySent->rowCount() !== 1 ||
                $updateItemSent->rowCount() !== 1
            ) {
                throw new RuntimeException(
                    'Successful SMTP delivery could not be fully recorded.'
                );
            }

            $pdo->commit();

            $sentCount++;

        } catch (Throwable $e) {

            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }

            error_log(
                'Campaign resend error: ' . $e->getMessage()
            );

            /*
             * If SMTP accepted the email but database persistence failed,
             * do not mark it failed automatically. That could cause
             * duplicate emails on a later retry.
             */

            if ($mailAccepted) {

    $unknownMessage =
        'SMTP accepted the message, but database confirmation failed. Manual review required.';

    try {

        $pdo->beginTransaction();

        $updateAttemptUnknown->execute([
            $unknownMessage,
            $item['attempt_id']
        ]);

        $updateDeliveryUnknown->execute([
            $unknownMessage,
            $item['delivery_id']
        ]);

        $updateItemUnknown->execute([
            $unknownMessage,
            $item['item_id']
        ]);

        $pdo->commit();

        $unknownCount++;

    } catch (Throwable $dbError) {

        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }

        error_log(
            'Failed to record unknown resend status. Delivery ID: '
            . $item['delivery_id']
            . '. Error: '
            . $dbError->getMessage()
        );
    }

    continue;
}

            $failureMessage = 'Delivery failed. Manual review required.';

            try {

                $pdo->beginTransaction();

                $updateAttemptFailed->execute([
                    $failureMessage,
                    $item['attempt_id']
                ]);

                $updateDeliveryFailed->execute([
                    $failureMessage,
                    $item['delivery_id']
                ]);

                $updateItemFailed->execute([
                    $item['item_id'],
                    $failureMessage
                ]);

                $pdo->commit();

            } catch (Throwable $dbError) {

                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }

                error_log(
                    'Resend status update error: '
                    . $dbError->getMessage()
                );
            }

            $failedCount++;
        }
    }

    /*
|--------------------------------------------------------------------------
| 4. Update Job Summary
|--------------------------------------------------------------------------
*/

$stmt = $pdo->prepare("
    SELECT
        SUM(item_status = 'pending') AS pending_count,
        SUM(item_status = 'processing') AS processing_count,
        SUM(item_status = 'unknown') AS unknown_count
    FROM campaign_email_resend_job_items
    WHERE job_id = ?
");

$stmt->execute([$jobId]);

$counts = $stmt->fetch(PDO::FETCH_ASSOC);

$pendingCount = (int) ($counts['pending_count'] ?? 0);
$processingCount = (int) ($counts['processing_count'] ?? 0);
$unknownCountExisting = (int) ($counts['unknown_count'] ?? 0);

$pdo->beginTransaction();

$stmt = $pdo->prepare("
    UPDATE campaign_email_resend_jobs
    SET
        job_status = CASE
            WHEN ? > 0 OR ? > 0 THEN 'processing'
            WHEN total_failed + ? > 0
              OR total_unknown + ? > 0
                THEN 'completed_with_errors'
            ELSE 'completed'
        END,

        completed_at = CASE
            WHEN ? = 0 AND ? = 0 THEN NOW()
            ELSE NULL
        END,

        total_sent = total_sent + ?,
        total_failed = total_failed + ?,
        total_unknown = total_unknown + ?

    WHERE id = ?
");

$stmt->execute([
    $pendingCount,
    $processingCount,
    $failedCount,
    $unknownCount,
    $pendingCount,
    $processingCount,
    $sentCount,
    $failedCount,
    $unknownCount,
    $jobId
]);

$pdo->commit();

$stmt = $pdo->prepare("
    SELECT
        job_status,
        total_recipients,
        total_sent,
        total_failed,
        total_unknown
    FROM campaign_email_resend_jobs
    WHERE id = ?
");

$stmt->execute([$jobId]);

$job = $stmt->fetch(PDO::FETCH_ASSOC);

$hasMore = in_array(
    $job['job_status'],
    ['pending', 'processing'],
    true
);

    writeResendAudit(
        $pdo,
        $campaignId,
        $adminId,
        'send_started',
        'success',
        'Campaign resend batch processed.',
        [
            'job_id' => $jobId,
            'processed' => count($claimedBatch),
            'sent' => $sentCount,
            'failed' => $failedCount,
            'remaining_pending' => $pendingCount,
            'batch_size' => RESEND_BATCH_SIZE
        ]
    );

    return [
        'job_id' => $jobId,
        'job_status' => $job['job_status'],
        'processed' => count($claimedBatch),
        'sent' => $sentCount,
        'failed' => $failedCount,
        'unknown' => $unknownCount,
'total_unknown' => (int) $job['total_unknown'],
        'total_recipients' => (int) $job['total_recipients'],
        'total_sent' => (int) $job['total_sent'],
        'total_failed' => (int) $job['total_failed'],
        'remaining_pending' => $pendingCount,
        'has_more' => $hasMore
    ];
}

/*
|--------------------------------------------------------------------------
| Request Validation
|--------------------------------------------------------------------------
*/

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    resendRespond(405, 'error', 'Method not allowed.');
}

try {

    $input = json_decode(
        file_get_contents('php://input'),
        true
    );

    if (!is_array($input)) {
        resendRespond(400, 'error', 'Invalid JSON request.');
    }

    $campaignId = (int) ($input['campaign_id'] ?? 0);
    $jobId = (int) ($input['job_id'] ?? 0);

    if (!$adminId) {
        resendRespond(401, 'error', 'Invalid admin session.');
    }

    /*
    |--------------------------------------------------------------------------
    | 1. Create New Resend Job
    |--------------------------------------------------------------------------
    */

    if ($jobId <= 0) {

        if ($campaignId <= 0) {
            resendRespond(422, 'error', 'Invalid campaign ID.');
        }

        $pdo->beginTransaction();

        $stmt = $pdo->prepare("
            SELECT
                id,
                campaign_name,
                status,
                start_date,
                end_date
            FROM campaigns
            WHERE id = ?
            FOR UPDATE
        ");

        $stmt->execute([$campaignId]);

        $campaign = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$campaign) {
            $pdo->rollBack();
            resendRespond(404, 'error', 'Campaign not found.');
        }

        if ($campaign['status'] !== 'active') {
            $pdo->rollBack();
            resendRespond(422, 'error', 'Campaign must be active.');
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
            $pdo->rollBack();
            resendRespond(
                422,
                'error',
                'Campaign is outside its scheduled period.'
            );
        }

        /*
         * Prevent multiple active resend jobs for one campaign.
         */

        $stmt = $pdo->prepare("
            SELECT id
            FROM campaign_email_resend_jobs
            WHERE campaign_id = ?
              AND job_status IN ('pending', 'processing')
            LIMIT 1
            FOR UPDATE
        ");

        $stmt->execute([$campaignId]);

        if ($stmt->fetchColumn()) {
            $pdo->rollBack();
            resendRespond(
                409,
                'error',
                'An active resend job already exists for this campaign.'
            );
        }

        /*
         * Validate approved email configuration.
         */

        $stmt = $pdo->prepare("
            SELECT
                ces.subject_override,
                ces.approval_status,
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
            $pdo->rollBack();
            resendRespond(
                422,
                'error',
                'Email configuration not found.'
            );
        }

        if ($configuration['approval_status'] !== 'approved') {
            $pdo->rollBack();
            resendRespond(
                422,
                'error',
                'Email configuration is not approved.'
            );
        }

        if ($configuration['template_status'] !== 'active') {
            $pdo->rollBack();
            resendRespond(
                422,
                'error',
                'Email template is not active.'
            );
        }

        $subject = trim(
            (string) ($configuration['subject_override'] ?? '')
        );

        if ($subject === '') {
            $subject = trim($configuration['subject']);
        }

        if (
            $subject === '' ||
            preg_match('/[\r\n]/', $subject)
        ) {
            $pdo->rollBack();
            resendRespond(422, 'error', 'Invalid email subject.');
        }

        $templateHtml = trim($configuration['body_html']);

        if ($templateHtml === '') {
            $pdo->rollBack();
            resendRespond(422, 'error', 'Email template is empty.');
        }

        /*
         * Select only previously sent or failed deliveries.
         */

        $stmt = $pdo->prepare("
            SELECT
                d.id,
                p.email
            FROM campaign_email_deliveries d
            INNER JOIN campaign_participants cp
                ON cp.id = d.campaign_participant_id
            INNER JOIN participants p
                ON p.id = cp.participant_id
            WHERE d.campaign_id = ?
              AND d.delivery_status IN ('sent', 'failed')
            ORDER BY d.id ASC
            FOR UPDATE
        ");

        $stmt->execute([$campaignId]);

        $eligibleRecipients = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $totalRecipients = count($eligibleRecipients);

        if ($totalRecipients === 0) {
            $pdo->rollBack();
            resendRespond(
                422,
                'error',
                'No eligible deliveries available for resend.'
            );
        }

        if ($totalRecipients > RESEND_MAX_RECIPIENTS) {
            $pdo->rollBack();
            resendRespond(
                422,
                'error',
                'Campaign exceeds the maximum recipient limit.'
            );
        }

        foreach ($eligibleRecipients as $recipient) {

            $email = trim((string) $recipient['email']);

            if (
                $email === '' ||
                !filter_var($email, FILTER_VALIDATE_EMAIL)
            ) {
                $pdo->rollBack();
                resendRespond(
                    422,
                    'error',
                    'One or more recipient email addresses are invalid.'
                );
            }
        }

        /*
         * Create job.
         */

        $stmt = $pdo->prepare("
            INSERT INTO campaign_email_resend_jobs (
                campaign_id,
                job_status,
                total_recipients,
                started_at
            )
            VALUES (?, 'processing', ?, NOW())
        ");

        $stmt->execute([
            $campaignId,
            $totalRecipients
        ]);

        $jobId = (int) $pdo->lastInsertId();

        /*
         * Create job items.
         */

        $insertItem = $pdo->prepare("
            INSERT INTO campaign_email_resend_job_items (
                job_id,
                delivery_id,
                item_status
            )
            VALUES (?, ?, 'pending')
        ");

        foreach ($eligibleRecipients as $recipient) {
            $insertItem->execute([
                $jobId,
                $recipient['id']
            ]);
        }

        $pdo->commit();

        writeResendAudit(
            $pdo,
            $campaignId,
            $adminId,
            'send_started',
            'success',
            'Campaign resend job created.',
            [
                'job_id' => $jobId,
                'total_recipients' => $totalRecipients
            ]
        );

    } else {

        /*
         * Existing job: load campaign and approved configuration.
         */

        $stmt = $pdo->prepare("
            SELECT
                j.id,
                j.campaign_id,
                j.job_status,
                c.status AS campaign_status,
                c.start_date,
                c.end_date
            FROM campaign_email_resend_jobs j
            INNER JOIN campaigns c
                ON c.id = j.campaign_id
            WHERE j.id = ?
            LIMIT 1
        ");

        $stmt->execute([$jobId]);

        $jobInfo = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$jobInfo) {
            resendRespond(404, 'error', 'Resend job not found.');
        }

        $campaignId = (int) $jobInfo['campaign_id'];

        if ($jobInfo['job_status'] === 'completed' ||
            $jobInfo['job_status'] === 'completed_with_errors') {

            resendRespond(
                200,
                'success',
                'Resend job has already completed.',
                [
                    'job_id' => $jobId,
                    'job_status' => $jobInfo['job_status'],
                    'has_more' => false
                ]
            );
        }

        if (
            $jobInfo['campaign_status'] !== 'active' ||
            empty($jobInfo['start_date']) ||
            empty($jobInfo['end_date'])
        ) {
            resendRespond(
                422,
                'error',
                'Campaign is not eligible for resend.'
            );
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
            resendRespond(
                422,
                'error',
                'Campaign is outside its scheduled period.'
            );
        }

        $stmt = $pdo->prepare("
            SELECT
                ces.subject_override,
                ces.approval_status,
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

        if (
            !$configuration ||
            $configuration['approval_status'] !== 'approved' ||
            $configuration['template_status'] !== 'active'
        ) {
            resendRespond(
                422,
                'error',
                'Approved email configuration is unavailable.'
            );
        }

        $subject = trim(
            (string) ($configuration['subject_override'] ?? '')
        );

        if ($subject === '') {
            $subject = trim($configuration['subject']);
        }

        $templateHtml = trim($configuration['body_html']);

        if (
            $subject === '' ||
            preg_match('/[\r\n]/', $subject) ||
            $templateHtml === ''
        ) {
            resendRespond(
                422,
                'error',
                'Invalid email configuration.'
            );
        }
    }

    /*
    |--------------------------------------------------------------------------
    | 2. Process One Batch
    |--------------------------------------------------------------------------
    */

    $result = processResendBatch(
        $pdo,
        $jobId,
        $campaignId,
        $adminId,
        $subject,
        $templateHtml,
        $configuration['body_text'] ?? ''
    );

    resendRespond(
        200,
        'success',
        'Campaign resend batch processed.',
        $result
    );

} catch (Throwable $e) {

    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }

    error_log(
        'Campaign Resend API Error: ' . $e->getMessage()
    );

    writeResendAudit(
        $pdo,
        $campaignId,
        $adminId,
        'send_failed',
        'failed',
        'Campaign resend encountered an internal error.',
        [
            'error' => 'Internal server error',
            'job_id' => $jobId
        ]
    );

    resendRespond(
        500,
        'error',
        'An internal server error occurred.'
    );
}