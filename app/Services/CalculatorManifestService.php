<?php

namespace App\Services;

use FilesystemIterator;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;
use RuntimeException;

class CalculatorManifestService
{
    /** @return array<string, mixed> */
    public function load(): array
    {
        $path = (string) config('calculators.manifest_path');
        if (! is_file($path) || ! is_readable($path)) {
            throw new RuntimeException('The code-owned calculator manifest is missing or unreadable.');
        }

        $manifest = json_decode((string) file_get_contents($path), true);
        if (! is_array($manifest) || ($manifest['schemaVersion'] ?? null) !== config('calculators.manifest_schema_version')) {
            throw new RuntimeException('The code-owned calculator manifest schema is unsupported.');
        }

        $digest = $manifest['digest'] ?? null;
        unset($manifest['digest']);
        $expected = hash('sha256', json_encode(
            $manifest,
            JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR,
        ));
        if (! is_string($digest) || ! hash_equals($expected, $digest)) {
            throw new RuntimeException('The code-owned calculator manifest digest is invalid or stale.');
        }
        if (($manifest['sourceFiles'] ?? null) !== $this->sourceFiles()) {
            throw new RuntimeException('The code-owned calculator manifest source fingerprint is stale.');
        }

        return [...$manifest, 'digest' => $digest];
    }

    /** @return list<array{path: string, sha256: string}> */
    private function sourceFiles(): array
    {
        $root = resource_path('js/calculator');
        if (! is_dir($root)) {
            throw new RuntimeException('The code-owned calculator source tree is missing.');
        }

        $files = [];
        $iterator = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($root, FilesystemIterator::SKIP_DOTS));
        foreach ($iterator as $file) {
            if (! $file->isFile() || ! str_ends_with($file->getFilename(), '.ts')) {
                continue;
            }
            $hash = hash_file('sha256', $file->getPathname());
            if ($hash === false) {
                throw new RuntimeException('A code-owned calculator source file is unreadable.');
            }
            $files[] = [
                'path' => str_replace('\\', '/', substr($file->getPathname(), strlen(base_path()) + 1)),
                'sha256' => $hash,
            ];
        }
        usort($files, fn (array $left, array $right) => strcmp($left['path'], $right['path']));

        return $files;
    }

    /** @return array<string, mixed>|null */
    public function definition(string $key, ?string $version = null): ?array
    {
        foreach ($this->load()['definitions'] ?? [] as $definition) {
            if (($definition['key'] ?? null) === $key && ($version === null || ($definition['version'] ?? null) === $version)) {
                return $definition;
            }
        }

        return null;
    }

    /** @return array<string, mixed>|null */
    public function formula(string $key, string $version): ?array
    {
        foreach ($this->load()['formulas'] ?? [] as $formula) {
            if (($formula['identifier'] ?? null) === $key && ($formula['version'] ?? null) === $version) {
                return $formula;
            }
        }

        return null;
    }

    /** @return array<string, mixed>|null */
    public function rule(string $key, string $version): ?array
    {
        foreach ($this->load()['rules'] ?? [] as $rule) {
            if (($rule['key'] ?? null) === $key && ($rule['version'] ?? null) === $version) {
                return $rule;
            }
        }

        return null;
    }
}
