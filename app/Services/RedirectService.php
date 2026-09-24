<?php

namespace App\Services;

use App\Models\Calculator;
use App\Models\Redirect;
use App\Models\User;
use App\Services\Seo\SeoLaunchService;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class RedirectService
{
    public function __construct(
        private readonly AuditLogger $audit,
        private readonly SeoLaunchService $seo,
    ) {}

    /** @param array<string, mixed> $data */
    public function save(array $data, User $actor, ?Redirect $redirect = null): Redirect
    {
        $source = $this->normalizePath((string) ($data['source_path'] ?? ''));
        $normalizedDestination = $this->normalizePath((string) ($data['destination_path'] ?? ''));
        $destination = $normalizedDestination === null ? null : $this->canonicalDestination($normalizedDestination);
        $status = (int) ($data['http_status'] ?? 301);
        $active = filter_var($data['is_active'] ?? false, FILTER_VALIDATE_BOOL);
        $errors = [];
        if ($source === null) {
            $errors['source_path'][] = 'Source must be an internal absolute path without a query or fragment.';
        }
        if ($destination === null) {
            $errors['destination_path'][] = 'Destination must be a current indexable canonical path without a query or fragment.';
        }
        if (! in_array($status, [301, 302, 307, 308], true)) {
            $errors['http_status'][] = 'Redirect status must be 301, 302, 307, or 308.';
        }
        if ($source !== null && $source === $destination) {
            $errors['destination_path'][] = 'A redirect cannot point to itself.';
        }
        if ($source !== null && $this->protectedSource($source)) {
            $errors['source_path'][] = 'This path is reserved by a public, admin, health, preview, or system route.';
        }
        if ($source !== null && Calculator::query()->get(['path'])->contains(fn (Calculator $calculator) => $this->normalizePath($calculator->path) === $source)) {
            $errors['source_path'][] = 'This path belongs to a calculator.';
        }
        if ($source !== null && Redirect::query()->where('source_path', $source)->when($redirect, fn ($query) => $query->where($redirect->getKeyName(), '!=', $redirect->getKey()))->exists()) {
            $errors['source_path'][] = 'Source path must be unique.';
        }
        if ($active && $destination !== null && Redirect::query()
            ->where('is_active', true)
            ->when($redirect, fn ($query) => $query->where($redirect->getKeyName(), '!=', $redirect->getKey()))
            ->where(fn ($query) => $query->where('source_path', $destination)->orWhere('destination_path', $source))
            ->exists()) {
            $errors['destination_path'][] = 'Active redirect chains and cycles are not allowed.';
        }
        if ($errors !== []) {
            throw ValidationException::withMessages($errors);
        }

        return DB::transaction(function () use ($redirect, $actor, $source, $destination, $status, $active, $data) {
            $model = $redirect ?? new Redirect;
            $before = $model->exists ? $model->attributesToArray() : null;
            $model->fill([
                'source_path' => $source,
                'destination_path' => $destination,
                'http_status' => $status,
                'is_active' => $active,
                'note' => $data['note'] ?? null,
                'created_by' => $model->created_by ?? $actor->getKey(),
                'updated_by' => $actor->getKey(),
            ])->save();
            $this->audit->record($actor, $before === null ? 'create' : 'redirect_change', $model, $before, $model->attributesToArray());

            return $model;
        });
    }

    private function normalizePath(string $path): ?string
    {
        if (! str_starts_with($path, '/') || str_starts_with($path, '//') || str_contains($path, '?') || str_contains($path, '#') || preg_match('#^[a-z]+://#i', $path)) {
            return null;
        }
        $normalized = '/'.trim($path, '/');

        return $normalized === '' ? '/' : $normalized;
    }

    private function protectedSource(string $path): bool
    {
        if ($path === '/') {
            return true;
        }
        foreach (['/admin', '/health', '/up', '/__dev', '/sitemap.xml', '/robots.txt'] as $prefix) {
            if ($path === $prefix || str_starts_with($path, $prefix.'/')) {
                return true;
            }
        }

        if ($this->seo->indexableEntries()->pluck('path')->contains(fn (string $indexablePath) => $this->normalizePath($indexablePath) === $path)) {
            return true;
        }

        return false;
    }

    private function canonicalDestination(string $normalizedPath): ?string
    {
        return $this->seo->indexableEntries()
            ->first(fn (array $entry) => $this->normalizePath($entry['path']) === $normalizedPath)['path'] ?? null;
    }
}
