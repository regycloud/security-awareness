<?php

header('Content-Type: application/json');

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../middleware/auth.php';

requireAdmin();

function response($status, $data)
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

    // GET: Retrieve all participants
    if ($method === 'GET') {

        $sql = "
            SELECT
                id,
                employee_id,
                employee_name,
                department,
                created_at
            FROM participants
            ORDER BY created_at DESC
        ";

        $stmt = $pdo->query($sql);
        $participants = $stmt->fetchAll();

        foreach ($participants as &$participant) {
            $participant['id'] = (int) $participant['id'];
        }

        response(200, [
            'status' => 'success',
            'data' => $participants
        ]);
    }

    // POST: Create participant
    if ($method === 'POST') {

        $data = getJsonInput();

        $employeeId = trim($data['employee_id'] ?? '');
        $employeeName = trim($data['employee_name'] ?? '');
        $department = trim($data['department'] ?? '');

        if (!$employeeId || !$employeeName) {
            response(422, [
                'status' => 'error',
                'message' => 'Employee ID and employee name are required.'
            ]);
        }

        // Maximum 50 participants
        $stmt = $pdo->query("
            SELECT COUNT(*) FROM participants
        ");

        $totalParticipants = (int) $stmt->fetchColumn();

        if ($totalParticipants >= 50) {
            response(422, [
                'status' => 'error',
                'message' => 'Maximum 50 participants allowed.'
            ]);
        }

        // Check duplicate employee ID
        $stmt = $pdo->prepare("
            SELECT id
            FROM participants
            WHERE employee_id = :employee_id
            LIMIT 1
        ");

        $stmt->execute([
            ':employee_id' => $employeeId
        ]);

        if ($stmt->fetch()) {
            response(409, [
                'status' => 'error',
                'message' => 'Employee ID already exists.'
            ]);
        }

        // Insert participant
        $sql = "
            INSERT INTO participants
                (employee_id, employee_name, department)
            VALUES
                (:employee_id, :employee_name, :department)
        ";

        $stmt = $pdo->prepare($sql);

        $stmt->execute([
            ':employee_id' => $employeeId,
            ':employee_name' => $employeeName,
            ':department' => $department
        ]);

        $id = (int) $pdo->lastInsertId();

        response(201, [
            'status' => 'success',
            'message' => 'Participant created successfully.',
            'data' => [
                'id' => $id,
                'employee_id' => $employeeId,
                'employee_name' => $employeeName,
                'department' => $department
            ]
        ]);
    }

    // PUT: Update participant
    if ($method === 'PUT') {

        $data = getJsonInput();

        $id = (int) ($data['id'] ?? 0);
        $employeeId = trim($data['employee_id'] ?? '');
        $employeeName = trim($data['employee_name'] ?? '');
        $department = trim($data['department'] ?? '');

        if (!$id || !$employeeId || !$employeeName) {
            response(422, [
                'status' => 'error',
                'message' => 'Invalid participant data.'
            ]);
        }

        // Check participant exists
        $stmt = $pdo->prepare("
            SELECT id
            FROM participants
            WHERE id = :id
            LIMIT 1
        ");

        $stmt->execute([':id' => $id]);

        if (!$stmt->fetch()) {
            response(404, [
                'status' => 'error',
                'message' => 'Participant not found.'
            ]);
        }

        // Check duplicate employee ID
        $stmt = $pdo->prepare("
            SELECT id
            FROM participants
            WHERE employee_id = :employee_id
            AND id != :id
            LIMIT 1
        ");

        $stmt->execute([
            ':employee_id' => $employeeId,
            ':id' => $id
        ]);

        if ($stmt->fetch()) {
            response(409, [
                'status' => 'error',
                'message' => 'Employee ID already exists.'
            ]);
        }

        // Update participant
        $sql = "
            UPDATE participants
            SET
                employee_id = :employee_id,
                employee_name = :employee_name,
                department = :department
            WHERE id = :id
        ";

        $stmt = $pdo->prepare($sql);

        $stmt->execute([
            ':employee_id' => $employeeId,
            ':employee_name' => $employeeName,
            ':department' => $department,
            ':id' => $id
        ]);

        response(200, [
            'status' => 'success',
            'message' => 'Participant updated successfully.',
            'data' => [
                'id' => $id,
                'employee_id' => $employeeId,
                'employee_name' => $employeeName,
                'department' => $department
            ]
        ]);
    }

    // DELETE: Delete participant and related records
    if ($method === 'DELETE') {

        $data = getJsonInput();
        $id = (int) ($data['id'] ?? 0);

        if (!$id) {
            response(422, [
                'status' => 'error',
                'message' => 'Participant ID is required.'
            ]);
        }

        $pdo->beginTransaction();

        // Delete related campaign events
        $stmt = $pdo->prepare("
            DELETE ce
            FROM campaign_events ce
            INNER JOIN campaign_participants cp
                ON ce.campaign_participant_id = cp.id
            WHERE cp.participant_id = :id
        ");

        $stmt->execute([':id' => $id]);

        // Delete campaign assignments
        $stmt = $pdo->prepare("
            DELETE FROM campaign_participants
            WHERE participant_id = :id
        ");

        $stmt->execute([':id' => $id]);

        // Delete participant
        $stmt = $pdo->prepare("
            DELETE FROM participants
            WHERE id = :id
        ");

        $stmt->execute([':id' => $id]);

        if ($stmt->rowCount() === 0) {
            $pdo->rollBack();

            response(404, [
                'status' => 'error',
                'message' => 'Participant not found.'
            ]);
        }

        $pdo->commit();

        response(200, [
            'status' => 'success',
            'message' => 'Participant deleted successfully.'
        ]);
    }

    header('Allow: GET, POST, PUT, DELETE');

    response(405, [
        'status' => 'error',
        'message' => 'Method not allowed.'
    ]);

} catch (Throwable $e) {

    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }

    error_log('Participant API error: ' . $e->getMessage());

    response(500, [
        'status' => 'error',
        'message' => 'An internal server error occurred.'
    ]);
}