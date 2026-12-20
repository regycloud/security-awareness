<?php

header('Content-Type: application/json; charset=utf-8');

require_once __DIR__ . '/../middleware/auth.php';
require_once __DIR__ . '/../config/mailer_service.php';

function respond($statusCode, $data)
{
    http_response_code($statusCode);

    echo json_encode($data);

    exit;
}

// Only allow POST requests.
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');

    respond(405, [
        'status' => 'error',
        'message' => 'Method not allowed.'
    ]);
}

// Require authenticated admin and valid CSRF token.
requireAdmin();

try {

    $config = require __DIR__ . '/../config/mailer.php';

    // Restrict test recipient to authenticated SMTP mailbox.
    $recipient = $config['username'];

    $mail = createMailer();

    $mail->isHTML(true);

    $mail->Subject = 'SecureTrack - SMTP Connection Test';

    $mail->Body = '
        <div style="font-family: Arial, sans-serif; line-height: 1.6;">
            <h2>SMTP Connection Successful</h2>
            <p>This is a test email from SecureTrack.</p>
            <p>Your SMTP configuration is working correctly.</p>
            <hr>
            <small>SecureTrack Mailer Test</small>
        </div>
    ';

    $mail->AltBody = '
        SMTP Connection Successful.

        This is a test email from SecureTrack.
        Your SMTP configuration is working correctly.
    ';

    $mail->addAddress($recipient);

    $mail->send();

    respond(200, [
        'status' => 'success',
        'message' => 'Test email accepted by SMTP server.',
        'recipient' => $recipient,
        'message_id' => $mail->getLastMessageID()
    ]);

} catch (Throwable $e) {

    error_log(
        'SMTP test error: ' . $e->getMessage()
    );

    respond(500, [
        'status' => 'error',
        'message' => 'Unable to send test email. Check server logs.'
    ]);
}