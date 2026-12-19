<?php

header('Content-Type: application/json; charset=utf-8');

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../middleware/auth.php';

requireAdmin();

/**
 * JSON response helper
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

try {

    $method = $_SERVER['REQUEST_METHOD'];

    /*
    |--------------------------------------------------------------------------
    | GET: Get participants assigned to a campaign
    |--------------------------------------------------------------------------
    */

    if ($method === 'GET') {

        $campaignId = filter_input(
            INPUT_GET,
            'campaign_id',
            FILTER_VALIDATE_INT
        );

        if (!$campaignId || $campaignId <= 0) {
            respond(400, 'error', 'Invalid campaign ID.');
        }

        $stmt = $pdo->prepare("
            SELECT
                cp.id AS assignment_id,
                cp.campaign_id,
                cp.participant_id,
                cp.created_at AS assigned_at,
                p.employee_id,
                p.employee_name,
                p.department
            FROM campaign_participants cp
            INNER JOIN participants p
                ON cp.participant_id = p.id
            WHERE cp.campaign_id = ?
            ORDER BY cp.created_at DESC
        ");

        $stmt->execute([$campaignId]);

        $participants = $stmt->fetchAll();

        respond(
            200,
            'success',
            'Campaign participants retrieved successfully.',
            $participants
        );
    }


    /*
    |--------------------------------------------------------------------------
    | POST: Assign participants to a campaign
    |--------------------------------------------------------------------------
    */

    if ($method === 'POST') {

        $input = json_decode(
            file_get_contents('php://input'),
            true
        );

        if (!is_array($input)) {
            respond(400, 'error', 'Invalid JSON request.');
        }

        $campaignId = isset($input['campaign_id'])
            ? (int) $input['campaign_id']
            : 0;

        $participantIds = $input['participant_ids'] ?? [];

        if ($campaignId <= 0) {
            respond(400, 'error', 'Invalid campaign ID.');
        }

        if (!is_array($participantIds) || empty($participantIds)) {
            respond(
                400,
                'error',
                'Please select at least one participant.'
            );
        }

        // Normalize participant IDs and remove duplicates
        $participantIds = array_values(array_unique(
            array_filter(
                array_map('intval', $participantIds),
                function ($id) {
                    return $id > 0;
                }
            )
        ));

        if (empty($participantIds)) {
            respond(400, 'error', 'Invalid participant IDs.');
        }

        $pdo->beginTransaction();

        // Check campaign exists
        $stmt = $pdo->prepare("
            SELECT id
            FROM campaigns
            WHERE id = ?
        ");

        $stmt->execute([$campaignId]);

        if (!$stmt->fetch()) {
            $pdo->rollBack();

            respond(404, 'error', 'Campaign not found.');
        }

        // Get existing assignments
        $stmt = $pdo->prepare("
            SELECT participant_id
            FROM campaign_participants
            WHERE campaign_id = ?
        ");

        $stmt->execute([$campaignId]);

        $existingIds = array_map(
            'intval',
            $stmt->fetchAll(PDO::FETCH_COLUMN)
        );

        // Only assign participants not already assigned
        $newParticipantIds = array_values(
            array_diff($participantIds, $existingIds)
        );

        // Maximum 50 participants per campaign
        if (
            count($existingIds) + count($newParticipantIds) > 50
        ) {
            $pdo->rollBack();

            respond(
                400,
                'error',
                'A campaign can have a maximum of 50 participants.'
            );
        }

        $createdAssignments = [];

        if (!empty($newParticipantIds)) {

            // Verify all participants exist
            $placeholders = implode(
                ',',
                array_fill(0, count($newParticipantIds), '?')
            );

            $stmt = $pdo->prepare("
                SELECT
                    id,
                    employee_id,
                    employee_name,
                    department
                FROM participants
                WHERE id IN ($placeholders)
            ");

            $stmt->execute($newParticipantIds);

            $validParticipants = $stmt->fetchAll();

            if (
                count($validParticipants) !== count($newParticipantIds)
            ) {
                $pdo->rollBack();

                respond(
                    400,
                    'error',
                    'One or more participants do not exist.'
                );
            }

            // Map participant details by ID
            $participantMap = [];

            foreach ($validParticipants as $participant) {
                $participantMap[(int) $participant['id']] = $participant;
            }

            // Prepare assignment insert
            $insertStmt = $pdo->prepare("
                INSERT INTO campaign_participants (
                    campaign_id,
                    participant_id,
                    tracking_token_hash
                )
                VALUES (?, ?, ?)
            ");

            foreach ($newParticipantIds as $participantId) {

                // Generate cryptographically secure random token
                $rawToken = bin2hex(random_bytes(32));

                // Store only SHA-256 hash in database
                $tokenHash = hash('sha256', $rawToken);

                $insertStmt->execute([
                    $campaignId,
                    $participantId,
                    $tokenHash
                ]);

                $participant = $participantMap[$participantId];

                // Return raw token only when assignment is created
                $createdAssignments[] = [
                    'assignment_id' => (int) $pdo->lastInsertId(),
                    'campaign_id' => $campaignId,
                    'participant_id' => $participantId,
                    'employee_id' => $participant['employee_id'],
                    'employee_name' => $participant['employee_name'],
                    'department' => $participant['department'],
                    'tracking_token' => $rawToken
                ];
            }
        }

        $pdo->commit();

        respond(
            200,
            'success',
            'Participants assigned successfully.',
            [
                'campaign_id' => $campaignId,
                'assigned_count' => count($createdAssignments),
                'assignments' => $createdAssignments
            ]
        );
    }


    /*
    |--------------------------------------------------------------------------
    | DELETE: Remove a participant from a campaign
    |--------------------------------------------------------------------------
    */

    if ($method === 'DELETE') {

        $input = json_decode(
            file_get_contents('php://input'),
            true
        );

        if (!is_array($input)) {
            respond(400, 'error', 'Invalid JSON request.');
        }

        $campaignId = isset($input['campaign_id'])
            ? (int) $input['campaign_id']
            : 0;

        $participantId = isset($input['participant_id'])
            ? (int) $input['participant_id']
            : 0;

        if ($campaignId <= 0 || $participantId <= 0) {
            respond(
                400,
                'error',
                'Invalid campaign or participant ID.'
            );
        }

        $pdo->beginTransaction();

        // Find assignment
        $stmt = $pdo->prepare("
            SELECT id
            FROM campaign_participants
            WHERE campaign_id = ?
              AND participant_id = ?
        ");

        $stmt->execute([
            $campaignId,
            $participantId
        ]);

        $assignment = $stmt->fetch();

        if (!$assignment) {
            $pdo->rollBack();

            respond(
                404,
                'error',
                'Campaign assignment not found.'
            );
        }

        $assignmentId = $assignment['id'];

        // Delete related campaign events
        $stmt = $pdo->prepare("
            DELETE FROM campaign_events
            WHERE campaign_participant_id = ?
        ");

        $stmt->execute([$assignmentId]);

        // Delete assignment
        $stmt = $pdo->prepare("
            DELETE FROM campaign_participants
            WHERE id = ?
        ");

        $stmt->execute([$assignmentId]);

        $pdo->commit();

        respond(
            200,
            'success',
            'Participant removed from campaign successfully.'
        );
    }


    /*
    |--------------------------------------------------------------------------
    | Unsupported method
    |--------------------------------------------------------------------------
    */

    respond(405, 'error', 'Method not allowed.');


} catch (Throwable $e) {

    if (
        isset($pdo) &&
        $pdo->inTransaction()
    ) {
        $pdo->rollBack();
    }

    error_log(
        'Campaign Participants API Error: ' . $e->getMessage()
    );

    respond(
        500,
        'error',
        'Internal server error.'
    );
}