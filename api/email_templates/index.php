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

function validateTemplateData($data, $isUpdate = false)
{
    $id = (int) ($data['id'] ?? 0);
    $name = trim($data['template_name'] ?? '');
    $subject = trim($data['subject'] ?? '');
    $bodyHtml = trim($data['body_html'] ?? '');
    $bodyText = trim($data['body_text'] ?? '');
    $status = $data['status'] ?? 'draft';

    $allowedStatuses = ['draft', 'active', 'archived'];

    if ($isUpdate && $id <= 0) {
        respond(422, [
            'status' => 'error',
            'message' => 'Template ID is required.'
        ]);
    }

    if ($name === '' || strlen($name) > 150) {
        respond(422, [
            'status' => 'error',
            'message' => 'Template name is required and must not exceed 150 characters.'
        ]);
    }

    if ($subject === '' || strlen($subject) > 255) {
        respond(422, [
            'status' => 'error',
            'message' => 'Subject is required and must not exceed 255 characters.'
        ]);
    }

    if ($bodyHtml === '') {
        respond(422, [
            'status' => 'error',
            'message' => 'HTML email body is required.'
        ]);
    }

    if (!in_array($status, $allowedStatuses, true)) {
        respond(422, [
            'status' => 'error',
            'message' => 'Invalid template status.'
        ]);
    }

    return [
        'id' => $id,
        'template_name' => $name,
        'subject' => $subject,
        'body_html' => $bodyHtml,
        'body_text' => $bodyText !== '' ? $bodyText : null,
        'status' => $status
    ];
}

$method = $_SERVER['REQUEST_METHOD'];

try {

    // GET: Retrieve templates
    if ($method === 'GET') {

        $id = (int) ($_GET['id'] ?? 0);

        if ($id > 0) {

            $stmt = $pdo->prepare("
                SELECT *
                FROM email_templates
                WHERE id = ?
                LIMIT 1
            ");

            $stmt->execute([$id]);
            $template = $stmt->fetch();

            if (!$template) {
                respond(404, [
                    'status' => 'error',
                    'message' => 'Email template not found.'
                ]);
            }

            $template['id'] = (int) $template['id'];

            respond(200, [
                'status' => 'success',
                'data' => $template
            ]);
        }

        $stmt = $pdo->query("
            SELECT
                id,
                template_name,
                subject,
                status,
                created_at,
                updated_at
            FROM email_templates
            ORDER BY created_at DESC
        ");

        $templates = $stmt->fetchAll();

        foreach ($templates as &$template) {
            $template['id'] = (int) $template['id'];
        }

        respond(200, [
            'status' => 'success',
            'data' => $templates
        ]);
    }

    // POST: Create template
    if ($method === 'POST') {

        $data = validateTemplateData(getJsonInput());

        $stmt = $pdo->prepare("
            INSERT INTO email_templates (
                template_name,
                subject,
                body_html,
                body_text,
                status
            )
            VALUES (?, ?, ?, ?, ?)
        ");

        $stmt->execute([
            $data['template_name'],
            $data['subject'],
            $data['body_html'],
            $data['body_text'],
            $data['status']
        ]);

        $id = (int) $pdo->lastInsertId();

        respond(201, [
            'status' => 'success',
            'message' => 'Email template created successfully.',
            'data' => [
                'id' => $id,
                'template_name' => $data['template_name'],
                'subject' => $data['subject'],
                'status' => $data['status']
            ]
        ]);
    }

    // PUT: Update template
    if ($method === 'PUT') {

        $data = validateTemplateData(getJsonInput(), true);

        $check = $pdo->prepare("
            SELECT id
            FROM email_templates
            WHERE id = ?
        ");

        $check->execute([$data['id']]);

        if (!$check->fetch()) {
            respond(404, [
                'status' => 'error',
                'message' => 'Email template not found.'
            ]);
        }

        $stmt = $pdo->prepare("
            UPDATE email_templates
            SET
                template_name = ?,
                subject = ?,
                body_html = ?,
                body_text = ?,
                status = ?
            WHERE id = ?
        ");

        $stmt->execute([
            $data['template_name'],
            $data['subject'],
            $data['body_html'],
            $data['body_text'],
            $data['status'],
            $data['id']
        ]);

        respond(200, [
            'status' => 'success',
            'message' => 'Email template updated successfully.'
        ]);
    }

    // DELETE: Archive template
    if ($method === 'DELETE') {

        $data = getJsonInput();
        $id = (int) ($data['id'] ?? 0);

        if ($id <= 0) {
            respond(422, [
                'status' => 'error',
                'message' => 'Template ID is required.'
            ]);
        }

        $check = $pdo->prepare("
            SELECT id
            FROM email_templates
            WHERE id = ?
        ");

        $check->execute([$id]);

        if (!$check->fetch()) {
            respond(404, [
                'status' => 'error',
                'message' => 'Email template not found.'
            ]);
        }

        $stmt = $pdo->prepare("
            UPDATE email_templates
            SET status = 'archived'
            WHERE id = ?
        ");

        $stmt->execute([$id]);

        respond(200, [
            'status' => 'success',
            'message' => 'Email template archived successfully.'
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

    error_log('Email Template API error: ' . $e->getMessage());

    respond(500, [
        'status' => 'error',
        'message' => 'An internal server error occurred.'
    ]);
}
