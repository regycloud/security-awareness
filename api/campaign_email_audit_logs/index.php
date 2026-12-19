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

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    header('Allow: GET');
    respond(405, 'error', 'Method not allowed.');
}

try {

    $page = max(1, (int) ($_GET['page'] ?? 1));

    $limit = (int) ($_GET['limit'] ?? 20);
    $limit = max(1, min(100, $limit));

    $offset = ($page - 1) * $limit;

    $campaignId = (int) ($_GET['campaign_id'] ?? 0);

    $eventType = trim($_GET['event_type'] ?? '');
    $eventStatus = trim($_GET['event_status'] ?? '');

    $allowedEventTypes = [
        'configuration_saved',
        'approved',
        'rejected',
        'dry_run',
        'send_started',
        'send_completed',
        'send_failed'
    ];

    $allowedStatuses = [
        'success',
        'failed',
        'blocked'
    ];

    if (
        $eventType !== '' &&
        !in_array($eventType, $allowedEventTypes, true)
    ) {
        respond(422, 'error', 'Invalid event type.');
    }

    if (
        $eventStatus !== '' &&
        !in_array($eventStatus, $allowedStatuses, true)
    ) {
        respond(422, 'error', 'Invalid event status.');
    }

    $where = [];
    $params = [];

    if ($campaignId > 0) {
        $where[] = 'l.campaign_id = ?';
        $params[] = $campaignId;
    }

    if ($eventType !== '') {
        $where[] = 'l.event_type = ?';
        $params[] = $eventType;
    }

    if ($eventStatus !== '') {
        $where[] = 'l.event_status = ?';
        $params[] = $eventStatus;
    }

    $whereSql = '';

    if (!empty($where)) {
        $whereSql = 'WHERE ' . implode(' AND ', $where);
    }

    // Total records
    $countSql = "
        SELECT COUNT(*)
        FROM campaign_email_audit_logs l
        $whereSql
    ";

    $countStmt = $pdo->prepare($countSql);
    $countStmt->execute($params);

    $totalRecords = (int) $countStmt->fetchColumn();

    // Audit log records
    $sql = "
        SELECT
            l.id,
            l.campaign_id,
            l.admin_id,
            l.event_type,
            l.event_status,
            l.event_summary,
            l.event_metadata,
            l.created_at,

            c.campaign_name,
            a.username AS admin_username

        FROM campaign_email_audit_logs l

        LEFT JOIN campaigns c
            ON c.id = l.campaign_id

        LEFT JOIN admins a
            ON a.id = l.admin_id

        $whereSql

        ORDER BY l.created_at DESC, l.id DESC

        LIMIT $limit OFFSET $offset
    ";

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);

    $logs = $stmt->fetchAll(PDO::FETCH_ASSOC);

    foreach ($logs as &$log) {

        $log['id'] = (int) $log['id'];

        $log['campaign_id'] = $log['campaign_id'] !== null
            ? (int) $log['campaign_id']
            : null;

        $log['admin_id'] = $log['admin_id'] !== null
            ? (int) $log['admin_id']
            : null;

        $metadata = json_decode(
            $log['event_metadata'] ?? '{}',
            true
        );

        $log['event_metadata'] = is_array($metadata)
            ? $metadata
            : [];

    }

    unset($log);

    $totalPages = (int) ceil($totalRecords / $limit);

    respond(
        200,
        'success',
        'Audit logs retrieved successfully.',
        [
            'logs' => $logs,
            'pagination' => [
                'current_page' => $page,
                'per_page' => $limit,
                'total_records' => $totalRecords,
                'total_pages' => $totalPages
            ]
        ]
    );

} catch (Throwable $e) {

    error_log(
        'Campaign Email Audit Logs Error: ' . $e->getMessage()
    );

    respond(
        500,
        'error',
        'An internal server error occurred.'
    );
}