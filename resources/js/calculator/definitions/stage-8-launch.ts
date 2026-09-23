import type { CalculatorDefinition, FieldDefinition } from '../definition.ts';

export type Stage8CalculatorKey =
    | 'fence_post_concrete'
    | 'fence_picket_spacing'
    | 'privacy_fence'
    | 'deck_screw'
    | 'deck_joist'
    | 'deck_footing'
    | 'drywall_mud'
    | 'drywall_tape'
    | 'ceiling_drywall'
    | 'flooring_waste'
    | 'underlayment'
    | 'tile_grout'
    | 'tile_box'
    | 'paver_sand'
    | 'insulation_bags'
    | 'gravel_driveway';

export type Stage8FormulaFamily =
    'linear_equal_spacing_v1' | 'coverage_package_v1' | 'fastener_grid_v1' | 'layer_volume_v1';

const length = (key: string, label: string, small = false): FieldDefinition => ({
    key,
    kind: 'measurement',
    label,
    description: `Enter the measured ${label.toLowerCase()} for this project.`,
    required: true,
    quantity: 'length',
    safeRangeSi: { min: 0.001, max: 10_000 },
    units: small
        ? { imperial: ['in', 'ft'], metric: ['mm', 'cm', 'm'] }
        : { imperial: ['ft', 'in'], metric: ['m', 'cm'] },
    defaultUnit: small ? { imperial: 'in', metric: 'mm' } : { imperial: 'ft', metric: 'm' },
    precision: 'length_practical',
    inputMode: 'decimal',
});

const area = (key: string, label: string, required = true): FieldDefinition => ({
    key,
    kind: 'measurement',
    label,
    description: `Enter the measured ${label.toLowerCase()}.`,
    required,
    quantity: 'area',
    safeRangeSi: { min: required ? 0.001 : 0, max: 10_000_000 },
    units: { imperial: ['ft2', 'yd2'], metric: ['m2'] },
    defaultUnit: { imperial: 'ft2', metric: 'm2' },
    precision: 'area_practical',
    inputMode: 'decimal',
});

const volume = (key: string, label: string, required = false): FieldDefinition => ({
    key,
    kind: 'measurement',
    label,
    description: `Use the ${label.toLowerCase()} stated for the selected material or package.`,
    required,
    quantity: 'volume',
    safeRangeSi: { min: 0.000001, max: 1_000_000 },
    units: { imperial: ['ft3', 'yd3'], metric: ['l', 'm3'] },
    defaultUnit: { imperial: 'ft3', metric: 'l' },
    precision: 'volume_practical',
    inputMode: 'decimal',
});

const density = (key: string, label: string): FieldDefinition => ({
    key,
    kind: 'measurement',
    label,
    description: 'Optional purchase-state bulk density from the supplier or product data.',
    required: false,
    quantity: 'density',
    safeRangeSi: { min: 1, max: 10_000 },
    units: { imperial: ['lb_ft3'], metric: ['kg_m3'] },
    defaultUnit: { imperial: 'lb_ft3', metric: 'kg_m3' },
    precision: 'volume_practical',
    inputMode: 'decimal',
});

const numeric = (key: string, label: string, min = 0, max = 10_000_000, required = true): FieldDefinition => ({
    key,
    kind: 'number',
    label,
    description: `Enter the project-specific ${label.toLowerCase()}.`,
    required,
    safeRange: { min, max },
    precision: 'ratio_practical',
    inputMode: 'decimal',
});

const whole = (key: string, label: string, required = true): FieldDefinition => ({
    key,
    kind: 'number',
    label,
    description: `Enter the project-specific ${label.toLowerCase()} as a whole number.`,
    required,
    safeRange: { min: 1, max: 10_000_000 },
    precision: 'whole_item_up',
    inputMode: 'numeric',
});

const percent = (key: string, label: string): FieldDefinition => ({
    key,
    kind: 'percentage',
    label,
    description: 'Enter an explicit project allowance; no hidden default is applied.',
    required: true,
    safeRange: { min: 0, max: 100 },
    precision: 'percent_practical',
    inputMode: 'decimal',
    suffix: '%',
});

const moneyFields = (packageLabel: string): readonly FieldDefinition[] => [
    {
        key: 'package_price',
        kind: 'money',
        label: `${packageLabel} price`,
        description: 'Optional non-negative amount without a currency symbol.',
        required: false,
        safeRange: { min: 0, max: 100_000_000 },
        precision: 'currency_minor_unit',
        inputMode: 'decimal',
    },
    {
        key: 'currency',
        kind: 'currency',
        label: 'Currency code',
        description: 'Required with price. Enter a three-letter code such as USD; no conversion occurs.',
        required: false,
    },
];

const select = (key: string, label: string, options: readonly { value: string; label: string }[]): FieldDefinition => ({
    key,
    kind: 'select',
    label,
    description: `Choose the ${label.toLowerCase()} that matches the measured project.`,
    required: true,
    options,
});

type Spec = Readonly<{
    calculatorKey: Stage8CalculatorKey;
    title: string;
    description: string;
    route: string;
    family: Stage8FormulaFamily;
    fields: readonly FieldDefinition[];
    requiredMetrics: readonly string[];
    optionalMetrics: readonly string[];
    sections: readonly Readonly<{ key: string; title: string; metricKeys: readonly string[] }>[];
}>;

const packageMetrics = ['package_count', 'purchase_quantity', 'total_cost'] as const;
const coverageMetrics = ['net_area', 'allowance_quantity', 'required_quantity'] as const;

export const STAGE8_CALCULATOR_SPECS: readonly Spec[] = [
    {
        calculatorKey: 'fence_post_concrete',
        title: 'Fence Post Concrete Calculator',
        description: 'Estimate concrete volume after post displacement, allowance, packages, and optional cost.',
        route: '/fence/fence-post-concrete-calculator/',
        family: 'layer_volume_v1',
        fields: [
            whole('hole_count', 'Hole count'),
            length('hole_diameter', 'Hole diameter', true),
            length('hole_depth', 'Hole depth', true),
            length('post_diameter', 'Post diameter', true),
            percent('waste_percentage', 'Concrete allowance'),
            volume('package_capacity', 'Concrete yield per package'),
            ...moneyFields('Package'),
        ],
        requiredMetrics: [
            'gross_hole_volume',
            'post_displacement_volume',
            'net_volume',
            'allowance_quantity',
            'required_quantity',
        ],
        optionalMetrics: packageMetrics,
        sections: [
            {
                key: 'volume_summary',
                title: 'Concrete estimate',
                metricKeys: [
                    'gross_hole_volume',
                    'post_displacement_volume',
                    'net_volume',
                    'allowance_quantity',
                    'required_quantity',
                ],
            },
            { key: 'purchase_summary', title: 'Optional purchase estimate', metricKeys: packageMetrics },
        ],
    },
    {
        calculatorKey: 'fence_picket_spacing',
        title: 'Fence Picket Spacing Calculator',
        description: 'Fit whole pickets with equal gaps that do not exceed the selected maximum.',
        route: '/fence/fence-picket-spacing-calculator/',
        family: 'linear_equal_spacing_v1',
        fields: [
            length('run_length', 'Clear run length'),
            length('member_width', 'Picket width', true),
            length('maximum_gap', 'Maximum clear gap', true),
            whole('package_capacity', 'Pickets per package', false),
            ...moneyFields('Package'),
        ],
        requiredMetrics: ['member_count', 'actual_spacing', 'occupied_length'],
        optionalMetrics: packageMetrics,
        sections: [
            {
                key: 'layout_summary',
                title: 'Picket layout',
                metricKeys: ['member_count', 'actual_spacing', 'occupied_length'],
            },
            { key: 'purchase_summary', title: 'Optional purchase estimate', metricKeys: packageMetrics },
        ],
    },
    {
        calculatorKey: 'privacy_fence',
        title: 'Privacy Fence Calculator',
        description: 'Estimate posts, infill, rails, and concrete as separate material lines.',
        route: '/fence/privacy-fence-calculator/',
        family: 'linear_equal_spacing_v1',
        fields: [
            length('run_length', 'Fence run length'),
            length('maximum_spacing', 'Maximum post spacing'),
            length('fence_height', 'Fence height'),
            select('infill_mode', 'Infill type', [
                { value: 'picket', label: 'Individual pickets' },
                { value: 'panel', label: 'Fence panels' },
            ]),
            length('member_width', 'Picket or panel width', true),
            length('member_gap', 'Picket gap', true),
            whole('rails_per_bay', 'Rails per bay'),
            volume('concrete_per_post', 'Concrete per post', true),
            whole('package_capacity', 'Infill units per package', false),
            ...moneyFields('Infill package'),
        ],
        requiredMetrics: ['post_count', 'bay_count', 'infill_count', 'rail_count', 'rail_length', 'concrete_volume'],
        optionalMetrics: packageMetrics,
        sections: [
            {
                key: 'layout_summary',
                title: 'Fence layout',
                metricKeys: ['post_count', 'bay_count', 'infill_count', 'rail_count', 'rail_length'],
            },
            { key: 'concrete_summary', title: 'Concrete estimate', metricKeys: ['concrete_volume'] },
            { key: 'purchase_summary', title: 'Optional infill purchase', metricKeys: packageMetrics },
        ],
    },
    {
        calculatorKey: 'deck_screw',
        title: 'Deck Screw Calculator',
        description: 'Estimate deck-board and joist crossings using project-specific fastening inputs.',
        route: '/deck/deck-screw-calculator/',
        family: 'fastener_grid_v1',
        fields: [
            length('surface_length', 'Deck length'),
            length('surface_width', 'Deck width'),
            length('member_width', 'Board face width', true),
            length('member_gap', 'Board gap', true),
            length('support_spacing', 'Joist spacing', true),
            whole('fasteners_per_crossing', 'Screws per board/joist crossing'),
            percent('allowance_percentage', 'Screw allowance'),
            whole('package_capacity', 'Screws per package', false),
            ...moneyFields('Screw package'),
        ],
        requiredMetrics: [
            'member_rows',
            'support_lines',
            'crossings',
            'base_fasteners',
            'allowance_quantity',
            'required_quantity',
        ],
        optionalMetrics: packageMetrics,
        sections: [
            {
                key: 'grid_summary',
                title: 'Fastener grid',
                metricKeys: ['member_rows', 'support_lines', 'crossings', 'base_fasteners'],
            },
            {
                key: 'quantity_summary',
                title: 'Screw estimate',
                metricKeys: ['allowance_quantity', 'required_quantity'],
            },
            { key: 'purchase_summary', title: 'Optional purchase estimate', metricKeys: packageMetrics },
        ],
    },
    {
        calculatorKey: 'deck_joist',
        title: 'Deck Joist Calculator',
        description: 'Plan joist count, equalized spacing, and linear material from approved project inputs.',
        route: '/deck/deck-joist-calculator/',
        family: 'linear_equal_spacing_v1',
        fields: [
            length('run_length', 'Deck width across joists'),
            length('member_length', 'Joist length'),
            length('maximum_spacing', 'Maximum joist spacing', true),
            percent('waste_percentage', 'Joist length allowance'),
            whole('package_capacity', 'Joists per package', false),
            ...moneyFields('Joist package'),
        ],
        requiredMetrics: ['member_count', 'actual_spacing', 'raw_length', 'allowance_quantity', 'required_quantity'],
        optionalMetrics: packageMetrics,
        sections: [
            {
                key: 'layout_summary',
                title: 'Joist layout',
                metricKeys: ['member_count', 'actual_spacing', 'raw_length'],
            },
            {
                key: 'quantity_summary',
                title: 'Material estimate',
                metricKeys: ['allowance_quantity', 'required_quantity'],
            },
            { key: 'purchase_summary', title: 'Optional purchase estimate', metricKeys: packageMetrics },
        ],
    },
    {
        calculatorKey: 'deck_footing',
        title: 'Deck Footing Calculator',
        description: 'Count a footing grid from user-approved row and column spacing.',
        route: '/deck/deck-footing-calculator/',
        family: 'linear_equal_spacing_v1',
        fields: [
            length('surface_length', 'Deck length'),
            length('surface_width', 'Deck width'),
            length('row_spacing', 'Maximum footing row spacing'),
            length('column_spacing', 'Maximum footing column spacing'),
            whole('package_capacity', 'Footings per package', false),
            ...moneyFields('Footing package'),
        ],
        requiredMetrics: [
            'row_count',
            'column_count',
            'row_spacing_actual',
            'column_spacing_actual',
            'required_quantity',
        ],
        optionalMetrics: packageMetrics,
        sections: [
            {
                key: 'grid_summary',
                title: 'Footing layout',
                metricKeys: [
                    'row_count',
                    'column_count',
                    'row_spacing_actual',
                    'column_spacing_actual',
                    'required_quantity',
                ],
            },
            { key: 'purchase_summary', title: 'Optional purchase estimate', metricKeys: packageMetrics },
        ],
    },
    {
        calculatorKey: 'drywall_mud',
        title: 'Drywall Mud Calculator',
        description: 'Estimate joint-compound containers from net area and explicit product coverage.',
        route: '/drywall/drywall-mud-calculator/',
        family: 'coverage_package_v1',
        fields: [
            area('gross_area', 'Gross drywall area'),
            area('excluded_area', 'Excluded area', false),
            numeric('application_factor', 'Coat/application factor', 0.1, 20),
            area('package_capacity', 'Coverage per container'),
            percent('allowance_percentage', 'Compound allowance'),
            ...moneyFields('Container'),
        ],
        requiredMetrics: coverageMetrics,
        optionalMetrics: packageMetrics,
        sections: [
            { key: 'coverage_summary', title: 'Compound coverage', metricKeys: coverageMetrics },
            { key: 'purchase_summary', title: 'Container estimate', metricKeys: packageMetrics },
        ],
    },
    {
        calculatorKey: 'drywall_tape',
        title: 'Drywall Tape Calculator',
        description: 'Estimate tape length and optional rolls from measured joints.',
        route: '/drywall/drywall-tape-calculator/',
        family: 'coverage_package_v1',
        fields: [
            length('required_length', 'Tapeable joint length'),
            percent('allowance_percentage', 'Tape allowance'),
            length('package_capacity', 'Tape length per roll'),
            ...moneyFields('Roll'),
        ],
        requiredMetrics: ['net_length', 'allowance_quantity', 'required_quantity'],
        optionalMetrics: packageMetrics,
        sections: [
            {
                key: 'length_summary',
                title: 'Tape estimate',
                metricKeys: ['net_length', 'allowance_quantity', 'required_quantity'],
            },
            { key: 'purchase_summary', title: 'Roll estimate', metricKeys: packageMetrics },
        ],
    },
    {
        calculatorKey: 'ceiling_drywall',
        title: 'Ceiling Drywall Calculator',
        description: 'Estimate ceiling sheets and optional packages from net area and sheet size.',
        route: '/drywall/ceiling-drywall-calculator/',
        family: 'coverage_package_v1',
        fields: [
            area('gross_area', 'Gross ceiling area'),
            area('excluded_area', 'Excluded area', false),
            percent('allowance_percentage', 'Sheet allowance'),
            length('sheet_length', 'Sheet length'),
            length('sheet_width', 'Sheet width'),
            whole('package_capacity', 'Sheets per package', false),
            ...moneyFields('Sheet package'),
        ],
        requiredMetrics: ['net_area', 'allowance_quantity', 'required_quantity', 'sheet_count'],
        optionalMetrics: packageMetrics,
        sections: [
            {
                key: 'coverage_summary',
                title: 'Ceiling sheet estimate',
                metricKeys: ['net_area', 'allowance_quantity', 'required_quantity', 'sheet_count'],
            },
            { key: 'purchase_summary', title: 'Optional package estimate', metricKeys: packageMetrics },
        ],
    },
    {
        calculatorKey: 'flooring_waste',
        title: 'Flooring Waste Calculator',
        description: 'Separate net installed area, explicit waste, and purchase quantity.',
        route: '/flooring/flooring-waste-calculator/',
        family: 'coverage_package_v1',
        fields: [
            area('gross_area', 'Gross floor area'),
            area('excluded_area', 'Excluded area', false),
            percent('allowance_percentage', 'Waste allowance'),
            area('package_capacity', 'Coverage per package', false),
            ...moneyFields('Package'),
        ],
        requiredMetrics: coverageMetrics,
        optionalMetrics: packageMetrics,
        sections: [
            { key: 'coverage_summary', title: 'Flooring quantity', metricKeys: coverageMetrics },
            { key: 'purchase_summary', title: 'Optional purchase estimate', metricKeys: packageMetrics },
        ],
    },
    {
        calculatorKey: 'underlayment',
        title: 'Underlayment Calculator',
        description: 'Estimate underlayment coverage and whole product packages.',
        route: '/flooring/underlayment-calculator/',
        family: 'coverage_package_v1',
        fields: [
            area('gross_area', 'Gross floor area'),
            area('excluded_area', 'Excluded area', false),
            percent('allowance_percentage', 'Overlap and waste allowance'),
            area('package_capacity', 'Coverage per roll or package'),
            ...moneyFields('Roll or package'),
        ],
        requiredMetrics: coverageMetrics,
        optionalMetrics: packageMetrics,
        sections: [
            { key: 'coverage_summary', title: 'Underlayment quantity', metricKeys: coverageMetrics },
            { key: 'purchase_summary', title: 'Package estimate', metricKeys: packageMetrics },
        ],
    },
    {
        calculatorKey: 'tile_grout',
        title: 'Tile Grout Calculator',
        description: 'Estimate theoretical joint volume from tile and joint geometry.',
        route: '/tile/tile-grout-calculator/',
        family: 'layer_volume_v1',
        fields: [
            area('gross_area', 'Tiled area'),
            length('tile_length', 'Tile length', true),
            length('tile_width', 'Tile width', true),
            length('joint_width', 'Joint width', true),
            length('joint_depth', 'Joint depth', true),
            percent('waste_percentage', 'Grout allowance'),
            volume('package_capacity', 'Grout volume per container'),
            ...moneyFields('Container'),
        ],
        requiredMetrics: ['joint_fraction', 'net_volume', 'allowance_quantity', 'required_quantity'],
        optionalMetrics: packageMetrics,
        sections: [
            {
                key: 'volume_summary',
                title: 'Theoretical grout estimate',
                metricKeys: ['joint_fraction', 'net_volume', 'allowance_quantity', 'required_quantity'],
            },
            { key: 'purchase_summary', title: 'Optional container estimate', metricKeys: packageMetrics },
        ],
    },
    {
        calculatorKey: 'tile_box',
        title: 'Tile Box Calculator',
        description: 'Estimate net tile area, waste, whole boxes, surplus, and optional cost.',
        route: '/tile/tile-box-calculator/',
        family: 'coverage_package_v1',
        fields: [
            area('gross_area', 'Gross tile area'),
            area('excluded_area', 'Excluded area', false),
            percent('allowance_percentage', 'Tile waste allowance'),
            area('package_capacity', 'Coverage per box'),
            ...moneyFields('Box'),
        ],
        requiredMetrics: coverageMetrics,
        optionalMetrics: packageMetrics,
        sections: [
            { key: 'coverage_summary', title: 'Tile quantity', metricKeys: coverageMetrics },
            { key: 'purchase_summary', title: 'Box estimate', metricKeys: packageMetrics },
        ],
    },
    {
        calculatorKey: 'paver_sand',
        title: 'Paver Sand Calculator',
        description: 'Estimate bedding-sand compacted, loose, waste, and purchase volume.',
        route: '/pavers/paver-sand-calculator/',
        family: 'layer_volume_v1',
        fields: [
            area('gross_area', 'Gross paved area'),
            area('excluded_area', 'Excluded area', false),
            length('layer_depth', 'Confirmed bedding depth', true),
            numeric('loose_multiplier', 'Loose-volume multiplier', 1, 3),
            percent('waste_percentage', 'Sand allowance'),
            density('bulk_density', 'Purchase bulk density'),
            volume('package_capacity', 'Volume per package'),
            ...moneyFields('Package'),
        ],
        requiredMetrics: ['net_area', 'compacted_volume', 'loose_volume', 'allowance_quantity', 'required_quantity'],
        optionalMetrics: ['purchase_mass', ...packageMetrics],
        sections: [
            {
                key: 'volume_summary',
                title: 'Bedding sand estimate',
                metricKeys: [
                    'net_area',
                    'compacted_volume',
                    'loose_volume',
                    'allowance_quantity',
                    'required_quantity',
                    'purchase_mass',
                ],
            },
            { key: 'purchase_summary', title: 'Optional package estimate', metricKeys: packageMetrics },
        ],
    },
    {
        calculatorKey: 'insulation_bags',
        title: 'Insulation Bags Calculator',
        description: 'Estimate bags from product coverage at the selected R-value and thickness.',
        route: '/insulation/insulation-bags-calculator/',
        family: 'coverage_package_v1',
        fields: [
            area('gross_area', 'Gross insulation area'),
            area('excluded_area', 'Excluded area', false),
            numeric('target_r_value', 'Target R-value', 1, 100),
            length('minimum_thickness', 'Product minimum installed thickness', true),
            area('package_capacity', 'Coverage per bag at target R-value'),
            percent('allowance_percentage', 'Installation allowance'),
            ...moneyFields('Bag'),
        ],
        requiredMetrics: ['net_area', 'target_r_value', 'minimum_thickness', 'allowance_quantity', 'required_quantity'],
        optionalMetrics: packageMetrics,
        sections: [
            {
                key: 'coverage_summary',
                title: 'Insulation estimate',
                metricKeys: [
                    'net_area',
                    'target_r_value',
                    'minimum_thickness',
                    'allowance_quantity',
                    'required_quantity',
                ],
            },
            { key: 'purchase_summary', title: 'Bag estimate', metricKeys: packageMetrics },
        ],
    },
    {
        calculatorKey: 'gravel_driveway',
        title: 'Gravel Driveway Calculator',
        description: 'Estimate compacted, loose, waste, and purchase gravel quantities.',
        route: '/driveway/gravel-driveway-calculator/',
        family: 'layer_volume_v1',
        fields: [
            area('gross_area', 'Gross driveway area'),
            area('excluded_area', 'Excluded area', false),
            length('layer_depth', 'Confirmed compacted gravel depth', true),
            numeric('loose_multiplier', 'Loose-volume multiplier', 1, 3),
            percent('waste_percentage', 'Gravel allowance'),
            density('bulk_density', 'Purchase bulk density'),
            volume('package_capacity', 'Volume per package'),
            ...moneyFields('Package'),
        ],
        requiredMetrics: ['net_area', 'compacted_volume', 'loose_volume', 'allowance_quantity', 'required_quantity'],
        optionalMetrics: ['purchase_mass', ...packageMetrics],
        sections: [
            {
                key: 'volume_summary',
                title: 'Driveway gravel estimate',
                metricKeys: [
                    'net_area',
                    'compacted_volume',
                    'loose_volume',
                    'allowance_quantity',
                    'required_quantity',
                    'purchase_mass',
                ],
            },
            { key: 'purchase_summary', title: 'Optional package estimate', metricKeys: packageMetrics },
        ],
    },
] as const;

export const STAGE8_CALCULATOR_DEFINITIONS: readonly CalculatorDefinition[] = STAGE8_CALCULATOR_SPECS.map((spec) => ({
    key: spec.calculatorKey,
    version: '1.0.0',
    title: spec.title,
    description: spec.description,
    route: spec.route,
    visibility: 'public',
    formula: { key: spec.family, version: '1.0.0' },
    unitSystems: ['imperial', 'metric'],
    defaultUnitSystem: 'imperial',
    fields: spec.fields,
    rules: [],
    materials: [],
    renderer: { sections: spec.sections },
    analyticsEvents: [
        'calculator_view',
        'calculation_started',
        'calculation_succeeded',
        'calculation_validation_failed',
        'unit_system_changed',
    ],
}));

export function stage8Spec(key: string): Spec | undefined {
    return STAGE8_CALCULATOR_SPECS.find((spec) => spec.calculatorKey === key);
}
