<?php

/**
 * SecureTrack - Email Open Tracking Pixel
 *
 * Endpoint:
 * GET /tracking/open.php?token=...
 *
 * Records email_opened against the specific delivery attempt.
 */

// Always return a transparent 1x1 GIF.
header('Content-Type: image/gif');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('Pragma: no-cache');
header('Expires: 0');

$transparentGif = base64_decode(
    'R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs='
);

function returnTrackingPixel($image)
{
    echo $image;
    exit;
}

// Only accept GET requests.
if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    http_response_code(200);
    returnTrackingPixel($transparentGif);
}

// Validate token format.
$token = $_GET['token'] ?? '';

if (
    !is_string($token) ||
    !preg_match('/\A[a-f0-9]{64}\z/', $token)
) {
    returnTrackingPixel($transparentGif);
}

try {

    require_once __DIR__ . '/../config/database.php';

    $tokenHash = hash('sha256', $token);

    /*
    |--------------------------------------------------------------------------
    | Find Delivery Attempt
    |--------------------------------------------------------------------------
    */

    $stmt = $pdo->prepare("
        SELECT
            a.id AS attempt_id,
            d.campaign_participant_id AS assignment_id,
            c.status AS campaign_status,
            c.start_date,
            c.end_date
        FROM campaign_email_delivery_attempts a
        INNER JOIN campaign_email_deliveries d
            ON d.id = a.delivery_id
        INNER JOIN campaigns c
            ON c.id = d.campaign_id
        WHERE a.tracking_token_hash = ?
        LIMIT 1
    ");

    $stmt->execute([$tokenHash]);

    $attempt = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$attempt) {
        returnTrackingPixel($transparentGif);
    }

    /*
    |--------------------------------------------------------------------------
    | Validate Campaign Period
    |--------------------------------------------------------------------------
    */

    $now = new DateTimeImmutable('now');

    $startDate = new DateTimeImmutable(
        $attempt['start_date']
    );

    $endDate = new DateTimeImmutable(
        $attempt['end_date']
    );

    if (
        $attempt['campaign_status'] !== 'active' ||
        $now < $startDate ||
        $now > $endDate
    ) {
        returnTrackingPixel($transparentGif);
    }

    /*
    |--------------------------------------------------------------------------
    | Record Email Open Event
    |--------------------------------------------------------------------------
    */

    $insert = $pdo->prepare("
        INSERT IGNORE INTO campaign_events (
            campaign_participant_id,
            delivery_attempt_id,
            event_type
        )
        VALUES (?, ?, 'email_opened')
    ");

    $insert->execute([
        $attempt['assignment_id'],
        $attempt['attempt_id']
    ]);

} catch (Throwable $e) {

    // Log server-side error without exposing the token.
    error_log(
        'SecureTrack Open Tracking Error: '
        . $e->getMessage()
    );

}

// Return transparent pixel.
returnTrackingPixel($transparentGif);