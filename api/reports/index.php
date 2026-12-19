<?php

require_once __DIR__ . '/../config/session.php';
require_once __DIR__ . '/../middleware/auth.php';

requireAdmin();

header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    http_response_code(405);
    echo json_encode([
        'status' => 'error',
        'message' => 'Method not allowed'
    ]);
    exit;
}

require_once __DIR__ . '/../config/database.php';

try {
    $campaignId = isset($_GET['campaign_id'])
        ? filter_var($_GET['campaign_id'], FILTER_VALIDATE_INT)
        : null;

    if (isset($_GET['campaign_id']) && (!$campaignId || $campaignId < 1)) {
        http_response_code(400);
        echo json_encode([
            'status' => 'error',
            'message' => 'Invalid campaign ID'
        ]);
        exit;
    }

    $sql = "
        SELECT
            cp.id AS assignment_id,
            cp.campaign_id,
            c.campaign_name,
            p.id AS participant_id,
            p.employee_id,
            p.employee_name,
            p.department,

            MAX(CASE WHEN ce.event_type = 'email_opened' THEN 1 ELSE 0 END) AS opened,
            MAX(CASE WHEN ce.event_type = 'link_clicked' THEN 1 ELSE 0 END) AS clicked,
            MAX(CASE WHEN ce.event_type = 'form_demo_interacted' THEN 1 ELSE 0 END) AS form_interacted,
            MAX(CASE WHEN ce.event_type = 'upload_demo_interacted' THEN 1 ELSE 0 END) AS upload_interacted,
            MAX(CASE WHEN ce.event_type = 'reported_email' THEN 1 ELSE 0 END) AS reported,

            MIN(ce.created_at) AS first_interaction,
            MAX(ce.created_at) AS last_interaction,

            MIN(CASE
                WHEN ce.event_type = 'link_clicked'
                THEN ce.created_at
            END) AS first_click,

            MIN(CASE
                WHEN ce.event_type = 'reported_email'
                THEN ce.created_at
            END) AS first_report

        FROM campaign_participants cp

        INNER JOIN campaigns c
            ON c.id = cp.campaign_id

        INNER JOIN participants p
            ON p.id = cp.participant_id

        LEFT JOIN campaign_events ce
            ON ce.campaign_participant_id = cp.id
    ";

    $params = [];

    if ($campaignId !== null) {
        $sql .= " WHERE cp.campaign_id = :campaign_id";
        $params['campaign_id'] = $campaignId;
    }

    $sql .= "
        GROUP BY
            cp.id,
            cp.campaign_id,
            c.campaign_name,
            p.id,
            p.employee_id,
            p.employee_name,
            p.department

        ORDER BY
            c.created_at DESC,
            p.employee_name ASC
    ";

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);

    $employees = $stmt->fetchAll(PDO::FETCH_ASSOC);

    $summary = [
        'assigned' => count($employees),
        'opened' => 0,
        'clicked' => 0,
        'form_interacted' => 0,
        'upload_interacted' => 0,
        'reported' => 0,
        'reported_before_click' => 0,
        'reported_after_click' => 0,
        'no_interaction' => 0
    ];

    foreach ($employees as &$employee) {
        $eventTypes = [
            'opened' => 'email_opened',
            'clicked' => 'link_clicked',
            'form_interacted' => 'form_demo_interacted',
            'upload_interacted' => 'upload_demo_interacted',
            'reported' => 'reported_email'
        ];

        foreach ($eventTypes as $key => $eventType) {
            $employee[$key] = (int) $employee[$key];
            $summary[$key] += $employee[$key];
        }

        $employee['reported_before_click'] = false;
        $employee['interaction_sequence'] = [];

        $hasClick = $employee['first_click'] !== null;
        $hasReport = $employee['first_report'] !== null;

        if ($hasReport && $hasClick) {
            if (strtotime($employee['first_report']) < strtotime($employee['first_click'])) {
                $employee['reported_before_click'] = true;
                $summary['reported_before_click']++;
            } else {
                $summary['reported_after_click']++;
            }
        } elseif ($hasReport && !$hasClick) {
            $summary['reported_before_click']++;
        }

        if (!$hasClick && !$hasReport && !$employee['opened'] && !$employee['form_interacted'] && !$employee['upload_interacted']) {
            $employee['behavior_category'] = 'No Interaction';
            $summary['no_interaction']++;
        } elseif ($employee['reported_before_click']) {
            $employee['behavior_category'] = 'Defensive';
        } elseif ($employee['reported'] && $employee['clicked']) {
            $employee['behavior_category'] = 'Reported After Click';
        } elseif ($employee['form_interacted'] || $employee['upload_interacted']) {
            $employee['behavior_category'] = 'High Interaction';
        } elseif ($employee['clicked']) {
            $employee['behavior_category'] = 'Link Clicked';
        } elseif ($employee['opened']) {
            $employee['behavior_category'] = 'Opened Only';
        } elseif ($employee['reported']) {
            $employee['behavior_category'] = 'Defensive';
        } else {
            $employee['behavior_category'] = 'Unclassified';
        }

        // Retrieve chronological event sequence
        $eventStmt = $pdo->prepare("
            SELECT event_type, created_at
            FROM campaign_events
            WHERE campaign_participant_id = ?
            ORDER BY created_at ASC, id ASC
        ");

        $eventStmt->execute([
            $employee['assignment_id']
        ]);

        $employee['interaction_sequence'] = $eventStmt->fetchAll(PDO::FETCH_ASSOC);

        $employee['reported_before_click'] = (bool) $employee['reported_before_click'];
    }

    unset($employee);

    echo json_encode([
        'status' => 'success',
        'message' => 'Reports retrieved successfully',
        'data' => [
            'summary' => $summary,
            'employees' => $employees
        ]
    ]);

} catch (PDOException $e) {
    error_log('Reports API Error: ' . $e->getMessage());

    http_response_code(500);

    echo json_encode([
        'status' => 'error',
        'message' => 'Unable to retrieve reports'
    ]);
}