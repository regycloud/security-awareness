<?php

header('Content-Type: application/json; charset=utf-8');

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../middleware/auth.php';
require_once __DIR__ . '/../config/mailer_service.php';

requireAdmin();

function respond($code, $data)
{
    http_response_code($code);
    echo json_encode($data);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    respond(405, [
        'status' => 'error',
        'message' => 'Method not allowed.'
    ]);
}

try {
    $input = json_decode(file_get_contents('php://input'), true);

    $campaignId = (int) ($input['campaign_id'] ?? 0);

    if ($campaignId <= 0) {
        respond(422, [
            'status' => 'error',
            'message' => 'Invalid campaign ID.'
        ]);
    }

    // Load approved campaign email configuration.
    $stmt = $pdo->prepare("
        SELECT
            ces.approval_status,
            ces.subject_override,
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

    $config = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$config) {
        respond(404, [
            'status' => 'error',
            'message' => 'Campaign email configuration not found.'
        ]);
    }

    if ($config['approval_status'] !== 'approved') {
        respond(422, [
            'status' => 'error',
            'message' => 'Campaign email configuration is not approved.'
        ]);
    }

    if ($config['template_status'] !== 'active') {
        respond(422, [
            'status' => 'error',
            'message' => 'Email template is not active.'
        ]);
    }

    $subject = trim(
        (string) ($config['subject_override'] ?: $config['subject'])
    );

    if ($subject === '' || preg_match('/[\r\n]/', $subject)) {
        respond(422, [
            'status' => 'error',
            'message' => 'Invalid email subject.'
        ]);
    }

    // Recipient is restricted to the authenticated SMTP mailbox.
    $allowedRecipients = [

    'regy@pgas-international.com',

    'regy888@gmail.com'

];

$recipient = trim((string) ($input['recipient'] ?? ''));

if (!in_array($recipient, $allowedRecipients, true)) {

    respond(403, [

        'status' => 'error',

        'message' => 'Recipient is not allowed for diagnostic testing.'

    ]);

}

    $mail = createMailer();

    // Log SMTP conversation to the PHP error log.
    $mail->SMTPDebug = 2;

    $mail->Debugoutput = function ($message, $level) {
        error_log("CAMPAIGN DIAGNOSTIC SMTP [$level]: " . $message);
    };

    $mail->addAddress($recipient);

    $mail->isHTML(true);

    $mail->Subject = '[DIAGNOSTIC] ' . $subject;

    $mail->Body = $config['body_html'];

    $mail->AltBody = trim((string) $config['body_text'])
        ?: 'SecureTrack campaign email diagnostic test.';

    $mail->send();

    $messageId = $mail->getLastMessageID();

    error_log(
        'CAMPAIGN DIAGNOSTIC SUCCESS: '
        . json_encode([
            'campaign_id' => $campaignId,
            'recipient' => $recipient,
            'message_id' => $messageId
        ])
    );

    respond(200, [
        'status' => 'success',
        'message' => 'Campaign diagnostic email accepted by SMTP.',
        'recipient' => $recipient,
        'message_id' => $messageId
    ]);

} catch (Throwable $e) {

    error_log(
        'CAMPAIGN DIAGNOSTIC ERROR: ' . $e->getMessage()
    );

    respond(500, [
        'status' => 'error',
        'message' => 'Diagnostic email failed. Check PHP error logs.'
    ]);
}