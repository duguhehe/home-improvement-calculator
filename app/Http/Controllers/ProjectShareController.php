<?php

namespace App\Http\Controllers;

use App\Models\ProjectShare;
use App\Services\AnonymousProjectAccess;
use App\Services\JsonDataComparator;
use App\Services\ProjectSnapshotValidator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Illuminate\View\View;

class ProjectShareController extends Controller
{
    public function __construct(
        private readonly AnonymousProjectAccess $access,
        private readonly ProjectSnapshotValidator $snapshots,
    ) {}

    public function create(Request $request, string $project): JsonResponse
    {
        $owned = $this->access->owned($request, $project);
        $secret = bin2hex(random_bytes(32));
        $share = $owned->shares()->create([
            'id' => (string) Str::uuid(),
            'token_hash' => hash('sha256', $secret),
            'permission' => 'view',
        ]);

        return response()->json([
            'shareId' => $share->id,
            'url' => route('shares.bootstrap', $share).'#'.$secret,
            'message' => 'Copy this link now. The secret cannot be recovered later.',
        ], 201);
    }

    public function revoke(Request $request, string $project, string $share): JsonResponse
    {
        $owned = $this->access->owned($request, $project);
        $record = $owned->shares()->findOrFail($share);
        $request->validate(['confirmation' => ['required', Rule::in(['revoke_share'])]]);
        $record->forceFill(['revoked_at' => now()])->save();

        return response()->json(['status' => 'revoked']);
    }

    public function bootstrap(string $share): View
    {
        $record = ProjectShare::findOrFail($share);
        abort_unless($record->revoked_at === null && ($record->expires_at === null || $record->expires_at->isFuture()), 404);

        return view('projects.share-bootstrap', ['share' => $record]);
    }

    public function exchange(Request $request, string $share): JsonResponse
    {
        $data = $request->validate(['secret' => ['required', 'string', 'regex:/^[a-f0-9]{64}$/']]);
        $record = ProjectShare::findOrFail($share);
        if ($record->revoked_at !== null || ($record->expires_at !== null && $record->expires_at->isPast())
            || ! hash_equals($record->token_hash, hash('sha256', $data['secret']))) {
            abort(404);
        }
        $request->session()->regenerate();
        $request->session()->put('share_view.'.$record->id, now()->addMinutes(30)->timestamp);

        return response()->json(['url' => route('shares.view', $record)]);
    }

    public function view(Request $request, string $share): View
    {
        $record = ProjectShare::findOrFail($share);
        $until = $request->session()->get('share_view.'.$record->id);
        if ($record->revoked_at !== null || ($record->expires_at !== null && $record->expires_at->isPast())
            || $record->permission !== 'view' || ! is_int($until) || $until < now()->timestamp) {
            abort(404);
        }
        $record->forceFill(['last_accessed_at' => now()])->save();
        $project = $record->project()->with(['items.calculator', 'items.currentSnapshot', 'shoppingSnapshots' => fn ($query) => $query->orderByDesc('version')->limit(1)])->firstOrFail();
        foreach ($project->items as $item) {
            $snapshot = $item->currentSnapshot;
            if ($snapshot === null || ! hash_equals($snapshot->payload_sha256, JsonDataComparator::digest($snapshot->payload_json))) {
                abort(409, 'Saved snapshot integrity check failed.');
            }
            try {
                $this->snapshots->validateStored($snapshot->payload_json);
            } catch (ValidationException) {
                abort(409, 'Saved snapshot schema is unsupported.');
            }
        }
        $shopping = $project->shoppingSnapshots->first();
        if ($shopping !== null && $shopping->source_revision === $project->revision) {
            $shopping->load('lines');
        } else {
            $shopping = null;
        }

        return view('projects.show', ['project' => $project, 'shopping' => $shopping, 'readOnly' => true]);
    }
}
