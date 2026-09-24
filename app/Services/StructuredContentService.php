<?php

namespace App\Services;

use Illuminate\Validation\ValidationException;

class StructuredContentService
{
    private const BLOCK_KEYS = [
        'paragraph' => ['type', 'text'],
        'section' => ['type', 'eyebrow', 'heading', 'paragraphs', 'items'],
        'steps' => ['type', 'eyebrow', 'heading', 'items'],
        'notice' => ['type', 'heading', 'text'],
        'source' => ['type', 'heading', 'text', 'link'],
        'diagram' => ['type', 'heading', 'caption', 'variant', 'labels'],
    ];

    /** @param array<string, mixed> $content
     * @return list<string>
     */
    public function validate(array $content): array
    {
        $errors = [];
        if (($content['version'] ?? null) !== config('calculators.content_schema_version')) {
            $errors[] = 'Structured content uses an unsupported schema version.';
        }
        if (array_diff(array_keys($content), ['version', 'blocks']) !== []) {
            $errors[] = 'Structured content contains unknown root fields.';
        }
        if (! isset($content['blocks']) || ! is_array($content['blocks']) || count($content['blocks']) > 40) {
            $errors[] = 'Structured content requires no more than 40 blocks.';

            return $errors;
        }
        if (strlen(json_encode($content, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR)) > 50_000) {
            $errors[] = 'Structured content exceeds the 50 KB limit.';
        }

        foreach ($content['blocks'] as $index => $block) {
            if (! is_array($block) || ! isset($block['type']) || ! is_string($block['type'])) {
                $errors[] = "Block {$index} must be an object with a type.";

                continue;
            }
            $type = $block['type'];
            if (! isset(self::BLOCK_KEYS[$type])) {
                $errors[] = "Block {$index} uses an unknown type.";

                continue;
            }
            if (array_diff(array_keys($block), self::BLOCK_KEYS[$type]) !== []) {
                $errors[] = "Block {$index} contains unknown fields.";
            }
            $this->validateBlock($block, $index, $errors);
        }

        return $errors;
    }

    /** @param array<string, mixed> $content */
    public function assertValid(array $content, string $field = 'content_json'): void
    {
        $errors = $this->validate($content);
        if ($errors !== []) {
            throw ValidationException::withMessages([$field => $errors]);
        }
    }

    /** @param array<string, mixed> $block
     * @param  list<string>  $errors
     */
    private function validateBlock(array $block, int|string $index, array &$errors): void
    {
        foreach (['text', 'eyebrow', 'heading'] as $field) {
            if (array_key_exists($field, $block)) {
                $this->validateText($block[$field], "Block {$index} {$field}", $errors);
            }
        }
        if ($block['type'] === 'diagram') {
            $this->validateText($block['caption'] ?? null, "Block {$index} caption", $errors);
            $variant = $block['variant'] ?? null;
            if (! is_string($variant) || ! in_array($variant, ['fence-run', 'deck-grid', 'drywall-surfaces', 'coverage-flow', 'layer-section'], true)) {
                $errors[] = "Block {$index} diagram uses an unsupported variant.";
            }
            $labels = $block['labels'] ?? null;
            if (! is_array($labels) || count($labels) < 3 || count($labels) > 6) {
                $errors[] = "Block {$index} diagram requires three to six labels.";
            } else {
                foreach ($labels as $label) {
                    $this->validateText($label, "Block {$index} diagram label", $errors);
                }
            }
        }
        if (in_array($block['type'], ['section', 'steps', 'notice', 'source'], true) && empty($block['heading'])) {
            $errors[] = "Block {$index} requires a heading.";
        }
        foreach (['paragraphs', 'items'] as $field) {
            if (array_key_exists($field, $block)) {
                if (! is_array($block[$field]) || count($block[$field]) > 20) {
                    $errors[] = "Block {$index} {$field} must be a list of no more than 20 strings.";

                    continue;
                }
                foreach ($block[$field] as $value) {
                    $this->validateText($value, "Block {$index} {$field}", $errors);
                }
            }
        }
        if ($block['type'] === 'steps' && empty($block['items'])) {
            $errors[] = "Block {$index} steps require items.";
        }
        if ($block['type'] === 'source') {
            $link = $block['link'] ?? null;
            if (! is_array($link) || array_diff(array_keys($link), ['label', 'url']) !== []) {
                $errors[] = "Block {$index} source requires a label and HTTPS URL.";
            } else {
                $this->validateText($link['label'] ?? null, "Block {$index} link label", $errors);
                if (! is_string($link['url'] ?? null) || ! str_starts_with($link['url'], 'https://')) {
                    $errors[] = "Block {$index} source URL must use HTTPS.";
                }
            }
        }
    }

    /** @param list<string> $errors */
    private function validateText(mixed $value, string $label, array &$errors): void
    {
        if (! is_string($value) || trim($value) === '' || mb_strlen($value) > 2_000) {
            $errors[] = "{$label} must be a non-empty string no longer than 2,000 characters.";

            return;
        }
        if (preg_match('/<\s*(script|iframe|object|embed)\b|\bon\w+\s*=|javascript\s*:/i', $value) === 1) {
            $errors[] = "{$label} contains prohibited executable markup or URL content.";
        }
    }
}
