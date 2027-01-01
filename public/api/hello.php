<?php

declare(strict_types=1);

header('Content-Type: application/json');

echo json_encode([
    'message' => 'Hello from PHP!',
    'time' => date('H:i:s'),
]);
