<?php

namespace App\Services;

use App\Models\Calculator;
use App\Models\CalculatorCategory;
use App\Models\CalculatorRuleSet;
use App\Models\Guide;
use App\Models\InternalLink;
use App\Models\Material;
use App\Models\MaterialPackage;
use App\Models\Redirect;
use App\Models\Source;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Validation\Rule;
use InvalidArgumentException;

class AdminResourceRegistry
{
    /** @return array<string, string> */
    public function navigation(): array
    {
        return collect($this->definitions())->mapWithKeys(fn (array $definition, string $key) => [$key => $definition['label']])->all();
    }

    /** @return array<string, mixed> */
    public function definition(string $resource): array
    {
        return $this->definitions()[$resource] ?? throw new InvalidArgumentException('Unknown CMS resource.');
    }

    /** @return class-string<Model> */
    public function modelClass(string $resource): string
    {
        return $this->definition($resource)['model'];
    }

    /** @return array<string, mixed> */
    public function rules(string $resource, ?Model $model = null): array
    {
        $definition = $this->definition($resource);
        $rules = [];
        foreach ($definition['fields'] as $name => $field) {
            $fieldRules = $field['rules'] ?? ['nullable'];
            if (($field['unique'] ?? false) === true) {
                $fieldRules[] = Rule::unique($model?->getTable() ?? (new $definition['model'])->getTable(), $name)->ignore($model?->getKey());
            }
            $rules[$name] = $fieldRules;
            if (isset($field['item_rules'])) {
                $rules[$name.'.*'] = $field['item_rules'];
            }
        }

        return $rules;
    }

    /** @return array<string, mixed> */
    public function options(array $field): array
    {
        if (isset($field['options'])) {
            return $field['options'];
        }
        if (! isset($field['relation'])) {
            return [];
        }

        $model = $field['relation'];

        return $model::query()->orderBy($field['option_label'])->pluck($field['option_label'], 'id')->all();
    }

    /** @return array<string, array<string, mixed>> */
    private function definitions(): array
    {
        $status = ['draft' => 'Draft', 'published' => 'Published', 'archived' => 'Archived'];
        $bool = ['1' => 'Yes', '0' => 'No'];
        $json = fn (string $label, bool $required = true) => ['label' => $label, 'type' => 'json', 'rules' => [$required ? 'required' : 'nullable', 'json']];

        return [
            'categories' => [
                'label' => 'Categories', 'model' => CalculatorCategory::class, 'title' => 'name',
                'fields' => [
                    'key' => ['label' => 'Key', 'rules' => ['required', 'string', 'max:100', 'regex:/^[a-z0-9_]+$/'], 'unique' => true],
                    'name' => ['label' => 'Name', 'rules' => ['required', 'string', 'max:255']],
                    'slug' => ['label' => 'Slug', 'rules' => ['required', 'string', 'max:255', 'regex:/^[a-z0-9-]+$/'], 'unique' => true],
                    'summary' => ['label' => 'Summary', 'type' => 'textarea', 'rules' => ['required', 'string', 'max:2000']],
                    'content_schema_version' => ['label' => 'Content schema', 'rules' => ['required', 'string', 'max:40']],
                    'content_json' => $json('Structured content JSON'),
                    'seo_title' => ['label' => 'SEO title', 'rules' => ['required', 'string', 'max:255']],
                    'meta_description' => ['label' => 'Meta description', 'type' => 'textarea', 'rules' => ['required', 'string', 'max:320']],
                    'editorially_reviewed_at' => ['label' => 'Editorial review date', 'type' => 'date', 'rules' => ['nullable', 'date']],
                    'editorial_review_note' => ['label' => 'Editorial review note', 'type' => 'textarea', 'rules' => ['nullable', 'string', 'max:2000']],
                    'status' => ['label' => 'Status', 'type' => 'select', 'options' => $status, 'rules' => ['required', Rule::in(array_keys($status))]],
                    'sort_order' => ['label' => 'Sort order', 'type' => 'number', 'rules' => ['required', 'integer', 'min:0', 'max:10000']],
                ],
            ],
            'calculators' => [
                'label' => 'Calculators', 'model' => Calculator::class, 'title' => 'title',
                'fields' => [
                    'calculator_category_id' => ['label' => 'Category', 'type' => 'select', 'relation' => CalculatorCategory::class, 'option_label' => 'name', 'rules' => ['required', 'exists:calculator_categories,id']],
                    'key' => ['label' => 'Key', 'rules' => ['required', 'string', 'max:100', 'regex:/^[a-z0-9_]+$/'], 'unique' => true],
                    'title' => ['label' => 'Title', 'rules' => ['required', 'string', 'max:255']],
                    'slug' => ['label' => 'Slug', 'rules' => ['required', 'string', 'max:255', 'regex:/^[a-z0-9-]+$/'], 'unique' => true],
                    'path' => ['label' => 'Public path', 'rules' => ['required', 'string', 'max:255', 'regex:#^/[a-z0-9/-]+/$#'], 'unique' => true],
                    'short_description' => ['label' => 'Short description', 'type' => 'textarea', 'rules' => ['required', 'string', 'max:2000']],
                    'definition_key' => ['label' => 'Definition key', 'rules' => ['required', 'string', 'max:100'], 'unique' => true],
                    'definition_version' => ['label' => 'Definition version', 'rules' => ['required', 'string', 'max:40']],
                    'formula_key' => ['label' => 'Formula key', 'rules' => ['required', 'string', 'max:100']],
                    'formula_version' => ['label' => 'Formula version', 'rules' => ['required', 'string', 'max:40']],
                    'default_unit_system' => ['label' => 'Default units', 'type' => 'select', 'options' => ['imperial' => 'Imperial', 'metric' => 'Metric'], 'rules' => ['required', Rule::in(['imperial', 'metric'])]],
                    'supported_unit_systems' => $json('Supported unit systems JSON'),
                    'content_schema_version' => ['label' => 'Content schema', 'rules' => ['required', 'string', 'max:40']],
                    'content_json' => $json('Structured content JSON'),
                    'seo_title' => ['label' => 'SEO title', 'rules' => ['required', 'string', 'max:255']],
                    'meta_description' => ['label' => 'Meta description', 'type' => 'textarea', 'rules' => ['required', 'string', 'max:320']],
                    'h1' => ['label' => 'H1', 'rules' => ['required', 'string', 'max:255']],
                    'editorially_reviewed_at' => ['label' => 'Editorial review date', 'type' => 'date', 'rules' => ['nullable', 'date']],
                    'editorial_review_note' => ['label' => 'Editorial review note', 'type' => 'textarea', 'rules' => ['nullable', 'string', 'max:2000']],
                    'required_source_ids' => ['label' => 'Required sources', 'type' => 'multiselect', 'relation' => Source::class, 'option_label' => 'title', 'rules' => ['required', 'array', 'min:1'], 'item_rules' => ['integer', 'exists:sources,id']],
                    'required_rule_set_ids' => ['label' => 'Required rule sets', 'type' => 'multiselect', 'relation' => CalculatorRuleSet::class, 'option_label' => 'key', 'rules' => ['array'], 'item_rules' => ['integer', 'exists:calculator_rule_sets,id']],
                    'material_ids' => ['label' => 'Materials', 'type' => 'multiselect', 'relation' => Material::class, 'option_label' => 'name', 'rules' => ['array'], 'item_rules' => ['integer', 'exists:materials,id']],
                ],
            ],
            'guides' => [
                'label' => 'Guides', 'model' => Guide::class, 'title' => 'title',
                'fields' => [
                    'calculator_category_id' => ['label' => 'Category', 'type' => 'select', 'relation' => CalculatorCategory::class, 'option_label' => 'name', 'rules' => ['nullable', 'exists:calculator_categories,id']],
                    'key' => ['label' => 'Key', 'rules' => ['required', 'string', 'max:100'], 'unique' => true],
                    'title' => ['label' => 'Title', 'rules' => ['required', 'string', 'max:255']],
                    'slug' => ['label' => 'Slug', 'rules' => ['required', 'string', 'max:255'], 'unique' => true],
                    'path' => ['label' => 'Path', 'rules' => ['required', 'string', 'max:255'], 'unique' => true],
                    'excerpt' => ['label' => 'Excerpt', 'type' => 'textarea', 'rules' => ['required', 'string', 'max:2000']],
                    'content_schema_version' => ['label' => 'Content schema', 'rules' => ['required', 'string', 'max:40']],
                    'content_json' => $json('Structured content JSON'),
                    'seo_title' => ['label' => 'SEO title', 'rules' => ['required', 'string', 'max:255']],
                    'meta_description' => ['label' => 'Meta description', 'type' => 'textarea', 'rules' => ['required', 'string', 'max:320']],
                    'editorially_reviewed_at' => ['label' => 'Editorial review date', 'type' => 'date', 'rules' => ['nullable', 'date']],
                    'editorial_review_note' => ['label' => 'Editorial review note', 'type' => 'textarea', 'rules' => ['nullable', 'string', 'max:2000']],
                    'status' => ['label' => 'Status', 'type' => 'select', 'options' => $status, 'rules' => ['required', Rule::in(array_keys($status))]],
                    'indexing_status' => ['label' => 'Indexing', 'type' => 'select', 'options' => ['noindex' => 'No index', 'index' => 'Index'], 'rules' => ['required', Rule::in(['noindex', 'index'])]],
                ],
            ],
            'sources' => [
                'label' => 'Sources', 'model' => Source::class, 'title' => 'title',
                'fields' => [
                    'key' => ['label' => 'Key', 'rules' => ['required', 'string', 'max:120'], 'unique' => true],
                    'publisher' => ['label' => 'Publisher', 'rules' => ['required', 'string', 'max:255']],
                    'title' => ['label' => 'Title', 'rules' => ['required', 'string', 'max:255']],
                    'citation' => ['label' => 'Citation', 'type' => 'textarea', 'rules' => ['required', 'string', 'max:2000']],
                    'source_type' => ['label' => 'Source type', 'rules' => ['required', 'string', 'max:80']],
                    'jurisdiction' => ['label' => 'Jurisdiction', 'rules' => ['nullable', 'string', 'max:255']],
                    'source_url' => ['label' => 'Source URL', 'type' => 'url', 'rules' => ['nullable', 'url:http,https', 'max:2000']],
                    'retrieved_at' => ['label' => 'Retrieved date', 'type' => 'date', 'rules' => ['nullable', 'date']],
                    'effective_at' => ['label' => 'Effective date', 'type' => 'date', 'rules' => ['nullable', 'date']],
                    'version' => ['label' => 'Version', 'rules' => ['required', 'string', 'max:40']],
                    'applicability' => ['label' => 'Applicability', 'type' => 'textarea', 'rules' => ['required', 'string', 'max:4000']],
                    'limitations_json' => $json('Limitations JSON'),
                    'status' => ['label' => 'Status', 'type' => 'select', 'options' => $status, 'rules' => ['required', Rule::in(array_keys($status))]],
                    'is_active' => ['label' => 'Active', 'type' => 'select', 'options' => $bool, 'rules' => ['required', 'boolean']],
                ],
            ],
            'rule-sets' => [
                'label' => 'Rule sets', 'model' => CalculatorRuleSet::class, 'title' => 'key',
                'fields' => [
                    'source_id' => ['label' => 'Source', 'type' => 'select', 'relation' => Source::class, 'option_label' => 'title', 'rules' => ['required', 'exists:sources,id']],
                    'key' => ['label' => 'Key', 'rules' => ['required', 'string', 'max:120']],
                    'version' => ['label' => 'Version', 'rules' => ['required', 'string', 'max:40']],
                    'schema_version' => ['label' => 'Schema version', 'rules' => ['required', 'string', 'max:40']],
                    'applicability_json' => $json('Applicability JSON'),
                    'rules_json' => $json('Rules JSON'),
                    'region_code' => ['label' => 'Region', 'rules' => ['nullable', 'string', 'max:12']],
                    'effective_at' => ['label' => 'Effective date', 'type' => 'date', 'rules' => ['nullable', 'date']],
                    'status' => ['label' => 'Status', 'type' => 'select', 'options' => $status, 'rules' => ['required', Rule::in(array_keys($status))]],
                    'is_active' => ['label' => 'Active', 'type' => 'select', 'options' => $bool, 'rules' => ['required', 'boolean']],
                ],
            ],
            'materials' => [
                'label' => 'Materials', 'model' => Material::class, 'title' => 'name',
                'fields' => [
                    'key' => ['label' => 'Key', 'rules' => ['required', 'string', 'max:120'], 'unique' => true],
                    'name' => ['label' => 'Name', 'rules' => ['required', 'string', 'max:255']],
                    'category' => ['label' => 'Category', 'rules' => ['required', 'string', 'max:100']],
                    'base_unit' => ['label' => 'Base unit', 'rules' => ['required', 'string', 'max:40']],
                    'default_density_kg_m3' => ['label' => 'Default density kg/m³', 'type' => 'number', 'step' => '0.0001', 'rules' => ['nullable', 'numeric', 'gt:0', 'max:100000']],
                    'attributes_json' => $json('Attributes JSON'),
                    'status' => ['label' => 'Status', 'type' => 'select', 'options' => $status, 'rules' => ['required', Rule::in(array_keys($status))]],
                    'is_active' => ['label' => 'Active', 'type' => 'select', 'options' => $bool, 'rules' => ['required', 'boolean']],
                    'source_id' => ['label' => 'Source', 'type' => 'select', 'relation' => Source::class, 'option_label' => 'title', 'rules' => ['nullable', 'exists:sources,id']],
                ],
            ],
            'packages' => [
                'label' => 'Packages', 'model' => MaterialPackage::class, 'title' => 'name',
                'fields' => [
                    'material_id' => ['label' => 'Material', 'type' => 'select', 'relation' => Material::class, 'option_label' => 'name', 'rules' => ['required', 'exists:materials,id']],
                    'source_id' => ['label' => 'Source', 'type' => 'select', 'relation' => Source::class, 'option_label' => 'title', 'rules' => ['nullable', 'exists:sources,id']],
                    'key' => ['label' => 'Key', 'rules' => ['required', 'string', 'max:120'], 'unique' => true],
                    'name' => ['label' => 'Name', 'rules' => ['required', 'string', 'max:255']],
                    'quantity_si' => ['label' => 'SI quantity', 'type' => 'number', 'step' => '0.00000001', 'rules' => ['required', 'numeric', 'gt:0']],
                    'quantity_unit' => ['label' => 'Quantity unit', 'rules' => ['required', 'string', 'max:40']],
                    'units_per_package' => ['label' => 'Units per package', 'type' => 'number', 'rules' => ['nullable', 'integer', 'min:1']],
                    'default_price_minor' => ['label' => 'Price in minor units', 'type' => 'number', 'rules' => ['nullable', 'integer', 'min:0']],
                    'currency' => ['label' => 'Currency', 'rules' => ['nullable', 'string', 'size:3', 'regex:/^[A-Z]{3}$/']],
                    'region_code' => ['label' => 'Region', 'rules' => ['nullable', 'string', 'max:12']],
                    'valid_from' => ['label' => 'Valid from', 'type' => 'date', 'rules' => ['nullable', 'date']],
                    'valid_to' => ['label' => 'Valid to', 'type' => 'date', 'rules' => ['nullable', 'date', 'after_or_equal:valid_from']],
                    'version' => ['label' => 'Version', 'rules' => ['required', 'string', 'max:40']],
                    'status' => ['label' => 'Status', 'type' => 'select', 'options' => $status, 'rules' => ['required', Rule::in(array_keys($status))]],
                    'is_active' => ['label' => 'Active', 'type' => 'select', 'options' => $bool, 'rules' => ['required', 'boolean']],
                ],
            ],
            'internal-links' => [
                'label' => 'Internal links', 'model' => InternalLink::class, 'title' => 'anchor_text',
                'fields' => [
                    'source_type' => ['label' => 'Source type', 'type' => 'select', 'options' => [Calculator::class => 'Calculator', Guide::class => 'Guide'], 'rules' => ['required', Rule::in([Calculator::class, Guide::class])]],
                    'source_id' => ['label' => 'Source ID', 'type' => 'number', 'rules' => ['required', 'integer', 'min:1']],
                    'target_type' => ['label' => 'Target type', 'type' => 'select', 'options' => [Calculator::class => 'Calculator', Guide::class => 'Guide'], 'rules' => ['required', Rule::in([Calculator::class, Guide::class])]],
                    'target_id' => ['label' => 'Target ID', 'type' => 'number', 'rules' => ['required', 'integer', 'min:1']],
                    'relationship' => ['label' => 'Relationship', 'rules' => ['required', 'string', 'max:40']],
                    'anchor_text' => ['label' => 'Anchor text', 'rules' => ['required', 'string', 'max:255']],
                    'sort_order' => ['label' => 'Sort order', 'type' => 'number', 'rules' => ['required', 'integer', 'min:0', 'max:10000']],
                    'is_active' => ['label' => 'Active', 'type' => 'select', 'options' => $bool, 'rules' => ['required', 'boolean']],
                ],
            ],
            'redirects' => [
                'label' => 'Redirects', 'model' => Redirect::class, 'title' => 'source_path',
                'fields' => [
                    'source_path' => ['label' => 'Source path', 'rules' => ['required', 'string', 'max:255']],
                    'destination_path' => ['label' => 'Destination path', 'rules' => ['required', 'string', 'max:255']],
                    'http_status' => ['label' => 'HTTP status', 'type' => 'select', 'options' => ['301' => '301', '302' => '302', '307' => '307', '308' => '308'], 'rules' => ['required', Rule::in([301, 302, 307, 308])]],
                    'is_active' => ['label' => 'Active', 'type' => 'select', 'options' => $bool, 'rules' => ['required', 'boolean']],
                    'note' => ['label' => 'Note', 'type' => 'textarea', 'rules' => ['nullable', 'string', 'max:1000']],
                ],
            ],
        ];
    }
}
