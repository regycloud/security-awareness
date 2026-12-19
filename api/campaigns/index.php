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

    // GET: Retrieve all campaigns
    if ($method === 'GET') {

        $sql = "
            SELECT
                c.id,
                c.campaign_name AS name,
                c.description,
                c.start_date,
                c.end_date,
                c.status,
                c.created_at,
                COUNT(cp.id) AS participants
            FROM campaigns c
            LEFT JOIN campaign_participants cp
                ON cp.campaign_id = c.id
            GROUP BY
                c.id,
                c.campaign_name,
                c.description,
                c.start_date,
                c.end_date,
                c.status,
                c.created_at
            ORDER BY c.created_at DESC
        ";

        $stmt = $pdo->query($sql);
        $campaigns = $stmt->fetchAll();

        foreach ($campaigns as &$campaign) {
            $campaign['id'] = (int) $campaign['id'];
            $campaign['participants'] = (int) $campaign['participants'];
        }

        respond(200, [
            'status' => 'success',
            'data' => $campaigns
        ]);
    }

    // POST: Create campaign
    if ($method === 'POST') {

        $data = getJsonInput();

        $name = trim($data['name'] ?? '');
        $description = trim($data['description'] ?? '');
        $startDate = $data['start_date'] ?? null;
        $endDate = $data['end_date'] ?? null;
        $status = $data['status'] ?? 'Draft';

        $allowedStatuses = ['Draft', 'Active', 'Completed'];

        if ($name === '' || !$startDate || !$endDate) {
            respond(422, [
                'status' => 'error',
                'message' => 'Campaign name and dates are required.'
            ]);
        }

        if (!in_array($status, $allowedStatuses, true)) {
            respond(422, [
                'status' => 'error',
                'message' => 'Invalid campaign status.'
            ]);
        }

        if (strtotime($endDate) < strtotime($startDate)) {
            respond(422, [
                'status' => 'error',
                'message' => 'End date cannot be earlier than start date.'
            ]);
        }

        $sql = "
            INSERT INTO campaigns (
                campaign_name,
                description,
                start_date,
                end_date,
                status
            )
            VALUES (?, ?, ?, ?, ?)
        ";

        $stmt = $pdo->prepare($sql);
        $stmt->execute([
            $name,
            $description,
            $startDate,
            $endDate,
            $status
        ]);

        $id = (int) $pdo->lastInsertId();

        respond(201, [
            'status' => 'success',
            'message' => 'Campaign created successfully.',
            'data' => [
                'id' => $id,
                'name' => $name,
                'description' => $description,
                'start_date' => $startDate,
                'end_date' => $endDate,
                'status' => $status,
                'participants' => 0
            ]
        ]);
    }

    // PUT: Update campaign
    if ($method === 'PUT') {

        $data = getJsonInput();

        $id = (int) ($data['id'] ?? 0);
        $name = trim($data['name'] ?? '');
        $description = trim($data['description'] ?? '');
        $startDate = $data['start_date'] ?? null;
        $endDate = $data['end_date'] ?? null;
        $status = $data['status'] ?? 'Draft';

        $allowedStatuses = ['Draft', 'Active', 'Completed'];

        if (!$id || $name === '' || !$startDate || !$endDate) {
            respond(422, [
                'status' => 'error',
                'message' => 'Invalid campaign data.'
            ]);
        }

        if (!in_array($status, $allowedStatuses, true)) {
            respond(422, [
                'status' => 'error',
                'message' => 'Invalid campaign status.'
            ]);
        }

        if (strtotime($endDate) < strtotime($startDate)) {
            respond(422, [
                'status' => 'error',
                'message' => 'End date cannot be earlier than start date.'
            ]);
        }

        $stmt = $pdo->prepare("
            UPDATE campaigns
            SET
                campaign_name = ?,
                description = ?,
                start_date = ?,
                end_date = ?,
                status = ?
            WHERE id = ?
        ");

        $stmt->execute([
            $name,
            $description,
            $startDate,
            $endDate,
            $status,
            $id
        ]);

        if ($stmt->rowCount() === 0) {
            $check = $pdo->prepare("
                SELECT id FROM campaigns WHERE id = ?
            ");
            $check->execute([$id]);

            if (!$check->fetch()) {
                respond(404, [
                    'status' => 'error',
                    'message' => 'Campaign not found.'
                ]);
            }
        }

        respond(200, [
            'status' => 'success',
            'message' => 'Campaign updated successfully.'
        ]);
    }

    // DELETE: Delete campaign and related records
    if ($method === 'DELETE') {

        $data = getJsonInput();
        $id = (int) ($data['id'] ?? 0);

        if (!$id) {
            respond(422, [
                'status' => 'error',
                'message' => 'Campaign ID is required.'
            ]);
        }

        $pdo->beginTransaction();

        $stmt = $pdo->prepare("
            DELETE ce
            FROM campaign_events ce
            INNER JOIN campaign_participants cp
                ON ce.campaign_participant_id = cp.id
            WHERE cp.campaign_id = ?
        ");
        $stmt->execute([$id]);

        $stmt = $pdo->prepare("
            DELETE FROM campaign_participants
            WHERE campaign_id = ?
        ");
        $stmt->execute([$id]);

        $stmt = $pdo->prepare("
            DELETE FROM campaigns
            WHERE id = ?
        ");
        $stmt->execute([$id]);

        if ($stmt->rowCount() === 0) {
            $pdo->rollBack();

            respond(404, [
                'status' => 'error',
                'message' => 'Campaign not found.'
            ]);
        }

        $pdo->commit();

        respond(200, [
            'status' => 'success',
            'message' => 'Campaign deleted successfully.'
        ]);
    }

    header('Allow: GET, POST, PUT, DELETE');

    respond(405, [
        'status' => 'error',
        'message' => 'Method not allowed.'
    ]);

} catch (Throwable $e) {

    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }

    error_log('Campaign API error: ' . $e->getMessage());

    respond(500, [
        'status' => 'error',
        'message' => 'An internal server error occurred.'
    ]);
}