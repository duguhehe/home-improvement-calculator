<?php

return [
    'indexable_url_range' => ['minimum' => 30, 'maximum' => 35],

    'home' => [
        'path' => '/',
        'title' => 'Home Improvement Calculators and Project Estimators',
        'description' => 'Plan home-improvement materials, purchase quantities, and optional costs with 20 tested calculators and practical measurement guides.',
    ],

    'hubs' => [
        'fence' => [
            'path' => '/fence/',
            'calculator_keys' => ['fence_post_concrete', 'fence_post_spacing', 'fence_picket_spacing', 'privacy_fence'],
            'guide_key' => 'measure_fence_project',
        ],
        'deck' => [
            'path' => '/deck/',
            'calculator_keys' => ['deck_screw', 'deck_joist', 'deck_footing'],
            'guide_key' => 'estimate_deck_materials',
        ],
        'drywall' => [
            'path' => '/drywall/',
            'calculator_keys' => ['drywall_screw', 'drywall_mud', 'drywall_tape', 'ceiling_drywall'],
            'guide_key' => 'measure_drywall_walls_ceilings',
        ],
        'flooring' => [
            'path' => '/flooring-tile/',
            'calculator_keys' => ['flooring_box', 'flooring_waste', 'underlayment', 'tile_grout', 'tile_box'],
            'guide_key' => 'calculate_flooring_tile_waste',
        ],
        'outdoor' => [
            'path' => '/outdoor-materials/',
            'calculator_keys' => ['paver_base', 'paver_sand', 'insulation_bags', 'gravel_driveway'],
            'guide_key' => 'estimate_paver_gravel_base_materials',
        ],
    ],

    'guides' => [
        'measure_fence_project' => '/guides/how-to-measure-a-fence-project/',
        'estimate_deck_materials' => '/guides/how-to-estimate-deck-materials/',
        'measure_drywall_walls_ceilings' => '/guides/how-to-measure-drywall-for-walls-and-ceilings/',
        'calculate_flooring_tile_waste' => '/guides/how-to-calculate-flooring-and-tile-waste/',
        'estimate_paver_gravel_base_materials' => '/guides/how-to-estimate-paver-gravel-and-base-materials/',
    ],

    'private_prefixes' => ['/admin', '/projects', '/shares', '/__dev', '/health', '/up'],
    'gone_paths' => [],
];
