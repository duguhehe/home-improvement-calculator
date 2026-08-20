<?php

return [
    'checks' => [
        'database' => (bool) env('HEALTH_CHECK_DATABASE', true),
        'cache' => (bool) env('HEALTH_CHECK_CACHE', true),
    ],
];
