<?php

namespace App\Services;

use App\Models\Project;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cookie;

final class AnonymousProjectAccess
{
    public const COOKIE = 'project_owner';

    public function ownerToken(Request $request): ?string
    {
        $token = $request->cookie(self::COOKIE);

        return is_string($token) && preg_match('/^[a-f0-9]{64}$/', $token) ? $token : null;
    }

    public function createToken(Request $request): string
    {
        $existing = $this->ownerToken($request);
        if ($existing !== null) {
            return $existing;
        }

        $token = bin2hex(random_bytes(32));
        Cookie::queue(cookie(
            self::COOKIE,
            $token,
            60 * 24 * 180,
            '/',
            null,
            app()->environment('production') || $request->isSecure(),
            true,
            false,
            'lax',
        ));

        return $token;
    }

    public function hash(string $token): string
    {
        return hash('sha256', $token);
    }

    public function owned(Request $request, string $projectId): Project
    {
        $token = $this->ownerToken($request);
        if ($token === null) {
            abort(404);
        }
        $project = Project::find($projectId);
        if ($project === null || ! hash_equals($project->anonymous_token_hash, $this->hash($token))) {
            abort(404);
        }

        return $project;
    }
}
