<?php

namespace App\Http\Controllers;

use App\Models\Calculator;
use App\Models\Project;
use App\Models\ProjectItem;
use App\Services\AnonymousProjectAccess;
use App\Services\JsonDataComparator;
use App\Services\ProjectEstimatorService;
use App\Services\ProjectSnapshotValidator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Illuminate\View\View;

class ProjectController extends Controller
{
    public function __construct(
        private readonly AnonymousProjectAccess $access,
        private readonly ProjectEstimatorService $estimator,
        private readonly ProjectSnapshotValidator $snapshots,
    ) {}

    public function index(Request $request): View
    {
        $token = $this->access->ownerToken($request);
        $projects = $token === null ? collect() : Project::query()
            ->where('anonymous_token_hash', $this->access->hash($token))
            ->where('status', 'active')->latest()->get();

        return view('projects.index', ['projects' => $projects]);
    }

    public function choices(Request $request): JsonResponse
    {
        $token = $this->access->ownerToken($request);
        $projects = $token === null ? collect() : Project::query()
            ->where('anonymous_token_hash', $this->access->hash($token))
            ->where('status', 'active')->latest()->get(['id', 'name']);

        return response()->json(['projects' => $projects]);
    }

    public function store(Request $request): JsonResponse|RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'min:1', 'max:120'],
            'unit_system' => ['required', Rule::in(['imperial', 'metric'])],
        ]);
        $token = $this->access->createToken($request);
        $project = Project::create([
            'id' => (string) Str::uuid(),
            'anonymous_token_hash' => $this->access->hash($token),
            'name' => trim($data['name']),
            'unit_system' => $data['unit_system'],
            'status' => 'active',
        ]);

        return $request->expectsJson()
            ? response()->json(['projectId' => $project->id, 'url' => route('projects.show', $project)], 201)
            : redirect()->route('projects.show', $project);
    }

    public function show(Request $request, string $project): View
    {
        $owned = $this->access->owned($request, $project);
        $owned->load(['items.calculator', 'items.currentSnapshot', 'shoppingSnapshots' => fn ($query) => $query->orderByDesc('version')->limit(1), 'shares' => fn ($query) => $query->whereNull('revoked_at')]);
        foreach ($owned->items as $item) {
            $this->verifySnapshot($item);
        }
        $shopping = $owned->shoppingSnapshots->first();
        if ($shopping !== null && $shopping->source_revision === $owned->revision) {
            $shopping->load('lines');
        } else {
            $shopping = null;
        }

        return view('projects.show', ['project' => $owned, 'shopping' => $shopping, 'readOnly' => false]);
    }

    public function update(Request $request, string $project): RedirectResponse
    {
        $owned = $this->access->owned($request, $project);
        $data = $request->validate(['name' => ['required', 'string', 'max:120']]);
        $owned->update(['name' => trim($data['name'])]);

        return back()->with('status', 'Project renamed.');
    }

    public function destroy(Request $request, string $project): RedirectResponse
    {
        $owned = $this->access->owned($request, $project);
        $request->validate(['confirmation' => ['required', Rule::in([$owned->name])]]);
        $owned->delete();

        return redirect()->route('projects.index')->with('status', 'Project deleted.');
    }

    public function addItem(Request $request, string $project): JsonResponse
    {
        $owned = $this->access->owned($request, $project);
        $data = $request->validate([
            'calculator_key' => ['required', 'string', 'max:80'],
            'name' => ['required', 'string', 'max:120'],
            'request_id' => ['required', 'uuid'],
            'snapshot' => ['required', 'array'],
        ]);
        $calculator = Calculator::query()->published()->where('key', $data['calculator_key'])->firstOrFail();
        $item = $this->estimator->addItem($owned, $calculator, trim($data['name']), $data['request_id'], $data['snapshot']);

        return response()->json(['itemId' => $item->id, 'projectUrl' => route('projects.show', $owned)], 201);
    }

    public function renameItem(Request $request, string $project, string $item): RedirectResponse
    {
        $owned = $this->access->owned($request, $project);
        $target = $owned->items()->findOrFail($item);
        $data = $request->validate(['name' => ['required', 'string', 'max:120']]);
        $target->update(['name' => trim($data['name'])]);

        return back()->with('status', 'Item renamed.');
    }

    public function removeItem(Request $request, string $project, string $item): RedirectResponse
    {
        $owned = $this->access->owned($request, $project);
        $target = $owned->items()->findOrFail($item);
        $request->validate(['confirmation' => ['required', Rule::in([$target->name])]]);
        $this->estimator->removeItem($owned, $target);

        return back()->with('status', 'Item removed; historical snapshots remain retained.');
    }

    public function reorder(Request $request, string $project): JsonResponse
    {
        $owned = $this->access->owned($request, $project);
        $data = $request->validate(['item_ids' => ['required', 'array', 'max:50'], 'item_ids.*' => ['required', 'uuid']]);
        $this->estimator->reorder($owned, $data['item_ids']);

        return response()->json(['status' => 'reordered']);
    }

    public function edit(Request $request, string $project, string $item): View
    {
        $owned = $this->access->owned($request, $project);
        $target = $owned->items()->with(['calculator.category', 'calculator.sources', 'currentSnapshot'])->findOrFail($item);
        $this->verifySnapshot($target);
        if ($target->calculator->status !== 'published') {
            abort(404);
        }

        return view('calculators.show', [
            'calculator' => $target->calculator,
            'preview' => false,
            'projectEdit' => ['projectId' => $owned->id, 'itemId' => $target->id, 'snapshotId' => $target->current_snapshot_id, 'snapshotUrl' => route('projects.items.snapshot', [$owned, $target])],
        ]);
    }

    public function snapshot(Request $request, string $project, string $item): JsonResponse
    {
        $owned = $this->access->owned($request, $project);
        $target = $owned->items()->with(['currentSnapshot', 'snapshots' => fn ($query) => $query->orderBy('created_at')])->findOrFail($item);
        $this->verifySnapshot($target);

        return response()->json([
            'itemId' => $target->id,
            'name' => $target->name,
            'currentSnapshotId' => $target->current_snapshot_id,
            'snapshot' => $target->currentSnapshot->payload_json,
            'history' => $target->snapshots->map(fn ($snapshot) => ['id' => $snapshot->id, 'calculatedAt' => $snapshot->calculated_at, 'formula' => $snapshot->payload_json['formula']]),
        ]);
    }

    public function confirm(Request $request, string $project, string $item): JsonResponse
    {
        $owned = $this->access->owned($request, $project);
        $target = $owned->items()->with('calculator')->findOrFail($item);
        $data = $request->validate([
            'previous_snapshot_id' => ['required', 'uuid'],
            'request_id' => ['required', 'uuid'],
            'snapshot' => ['required', 'array'],
            'confirmation' => ['required', Rule::in(['replace_snapshot'])],
        ]);
        $snapshot = $this->estimator->replaceSnapshot($owned, $target, $data['previous_snapshot_id'], $data['request_id'], $data['snapshot']);

        return response()->json(['snapshotId' => $snapshot->id, 'projectUrl' => route('projects.show', $owned)]);
    }

    public function saveShopping(Request $request, string $project): JsonResponse
    {
        $owned = $this->access->owned($request, $project);
        $data = $request->validate(['shopping' => ['required', 'array']]);
        $snapshot = $this->estimator->saveShopping($owned, $data['shopping']);

        return response()->json(['version' => $snapshot->version]);
    }

    public function print(Request $request, string $project): View
    {
        $owned = $this->access->owned($request, $project);
        $owned->load(['items.calculator', 'items.currentSnapshot', 'shoppingSnapshots' => fn ($query) => $query->orderByDesc('version')->limit(1)]);
        foreach ($owned->items as $item) {
            $this->verifySnapshot($item);
        }
        $shopping = $owned->shoppingSnapshots->first();
        if ($shopping !== null && $shopping->source_revision === $owned->revision) {
            $shopping->load('lines');
        } else {
            $shopping = null;
        }

        return view('projects.print', ['project' => $owned, 'shopping' => $shopping]);
    }

    private function verifySnapshot(ProjectItem $item): void
    {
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
}
