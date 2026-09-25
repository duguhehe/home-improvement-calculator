<?php

$affiliateMode = env('AFFILIATE_MODE', 'disabled');
$affiliateMockDestination = env('AFFILIATE_MOCK_DESTINATION');

return [
    'kill_switch' => filter_var(env('THIRD_PARTY_KILL_SWITCH', true), FILTER_VALIDATE_BOOL),

    'analytics' => [
        'mode' => env('ANALYTICS_MODE', 'disabled'),
        'ingestion_enabled' => filter_var(env('ANALYTICS_INGESTION_ENABLED', false), FILTER_VALIDATE_BOOL),
        'dictionary' => resource_path('data/analytics-event-dictionary.json'),
        'retention_days' => 90,
        'max_payload_bytes' => 2048,
    ],

    'consent' => [
        'policy_version' => '1.0.0',
        'browser_storage_name' => 'calculator_consent_v1',
        'legal_copy_status' => 'placeholder_pending_owner_and_jurisdiction',
    ],

    'affiliate' => [
        'mode' => $affiliateMode,
        'approved_destinations' => $affiliateMode === 'mock' && is_string($affiliateMockDestination)
            ? ['mock_materials' => $affiliateMockDestination]
            : [],
    ],

    'ads' => [
        'mode' => env('ADS_MODE', 'disabled'),
        'placements' => [
            'calculator_content_end' => ['minimum_height' => 180, 'pages' => ['calculator']],
            'guide_content_end' => ['minimum_height' => 180, 'pages' => ['guide']],
            'hub_content_end' => ['minimum_height' => 180, 'pages' => ['hub']],
        ],
        'forbidden_placements' => [
            'between_input_and_primary_result',
            'calculate_button',
            'validation_summary',
            'error_message',
            'project_action',
            'print_view',
            'share_page',
            'blocking_interstitial',
        ],
    ],

    'cache' => [
        'enabled' => filter_var(env('PUBLIC_PAGE_CACHE_ENABLED', true), FILTER_VALIDATE_BOOL),
        'ttl_seconds' => (int) env('PUBLIC_PAGE_CACHE_TTL', 300),
        'stale_while_revalidate_seconds' => 60,
    ],

    'performance' => json_decode((string) file_get_contents(resource_path('data/performance-budgets.json')), true, flags: JSON_THROW_ON_ERROR),
];
