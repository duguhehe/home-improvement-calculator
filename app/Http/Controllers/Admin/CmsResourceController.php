<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Calculator;
use App\Models\CalculatorCategory;
use App\Models\CalculatorRuleSet;
use App\Models\InternalLink;
use App\Models\Material;
use App\Models\Redirect;
use App\Models\Source;
use App\Services\AdminResourceRegistry;
use App\Services\AuditLogger;
use App\Services\CmsRecordPublicationService;
use App\Services\RedirectService;
use App\Services\StructuredContentService;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\QueryException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;
use Illuminate\View\View;

class CmsResourceController extends Controller
{
    public function __construct(
        private readonly AdminResourceRegistry $registry,
        private readonly AuditLogger $audit,
        private readonly RedirectService $redirects,
        private readonly StructuredContentService $structuredContent,
        private readonly CmsRecordPublicationService $publication,
    ) {}

    public function index(string $resource): View
    {
        Gate::authorize('access-admin');
        $definition = $this->registry->definition($resource);
        $models = $definition['model']::query()->latest('id')->paginate(25);

        return view('admin.resources.index', compact('resource', 'definition', 'models'));
    }

    public function create(string $resource): View
    {
        Gate::authorize('edit-content');

        return $this->form($resource, null);
    }

    public function store(Request $request, string $resource): RedirectResponse
    {
        Gate::authorize('edit-content');
        $data = $this->validatedData($request, $resource);
        if ($resource === 'redirects') {
            $model = $this->redirects->save($data, $request->user());
        } else {
            $class = $this->registry->modelClass($resource);
            $model = new $class;
            $data = $this->normalize($resource, $data, $model, $request);
            $model->fill($data)->save();
            $this->syncRelations($model, $data);
            $this->audit->record($request->user(), 'create', $model, null, $model->attributesToArray());
        }

        return redirect()->route('admin.resources.edit', [$resource, $model])->with('status', 'Record created.');
    }

    public function edit(string $resource, int $record): View
    {
        Gate::authorize('edit-content');
        $model = $this->find($resource, $record);

        return $this->form($resource, $model);
    }

    public function preview(string $resource, int $record): View
    {
        Gate::authorize('access-admin');
        if (! in_array($resource, ['categories', 'guides'], true)) {
            abort(404);
        }
        $model = $this->find($resource, $record);

        return view('admin.resources.preview', compact('resource', 'model'));
    }

    public function update(Request $request, string $resource, int $record): RedirectResponse
    {
        Gate::authorize('edit-content');
        $model = $this->find($resource, $record);
        $this->assertEditable($model);
        $data = $this->validatedData($request, $resource, $model);
        if ($model instanceof Redirect) {
            $this->redirects->save($data, $request->user(), $model);
        } else {
            $before = $model->attributesToArray();
            $data = $this->normalize($resource, $data, $model, $request);
            $model->fill($data)->save();
            $this->syncRelations($model, $data);
            $this->audit->record($request->user(), 'update', $model, $before, $model->attributesToArray());
        }

        return back()->with('status', 'Record updated.');
    }

    public function destroy(Request $request, string $resource, int $record): RedirectResponse
    {
        Gate::authorize('edit-content');
        $request->validate(['confirm' => ['accepted']]);
        $model = $this->find($resource, $record);
        $this->assertEditable($model);
        if ($model instanceof Calculator && $model->status === 'published') {
            throw ValidationException::withMessages(['delete' => 'Published calculators must be unpublished before deletion.']);
        }
        $before = $model->attributesToArray();
        try {
            $model->delete();
            $this->audit->record($request->user(), 'delete', $model, $before, null);
        } catch (QueryException) {
            if ($model->isFillable('is_active')) {
                $model->forceFill(['is_active' => false])->save();
                $this->audit->record($request->user(), 'deactivate', $model, $before, $model->attributesToArray());
            } elseif ($model->isFillable('status')) {
                $model->forceFill(['status' => 'archived'])->save();
                $this->audit->record($request->user(), 'archive', $model, $before, $model->attributesToArray());
            } else {
                throw ValidationException::withMessages(['delete' => 'This referenced record cannot be deleted.']);
            }
        }

        return redirect()->route('admin.resources.index', $resource)->with('status', 'Record removed or safely deactivated.');
    }

    public function transition(Request $request, string $resource, int $record, string $transition): RedirectResponse
    {
        Gate::authorize('publish-content');
        $model = $this->find($resource, $record);
        if (! $model->isFillable('status') || $model instanceof Calculator) {
            abort(404);
        }
        if ($transition !== 'publish') {
            $request->validate(['confirm' => ['accepted']]);
            $this->assertEditable($model);
        }
        $this->publication->transition($model, $request->user(), $transition);

        return back()->with('status', 'Publication status updated.');
    }

    private function form(string $resource, ?Model $model): View
    {
        $definition = $this->registry->definition($resource);
        $options = [];
        foreach ($definition['fields'] as $name => $field) {
            $options[$name] = $this->registry->options($field);
        }

        return view('admin.resources.form', compact('resource', 'definition', 'model', 'options'));
    }

    /** @return array<string, mixed> */
    private function validatedData(Request $request, string $resource, ?Model $model = null): array
    {
        return $request->validate($this->registry->rules($resource, $model));
    }

    /** @param array<string, mixed> $data
     * @return array<string, mixed>
     */
    private function normalize(string $resource, array $data, Model $model, Request $request): array
    {
        $definition = $this->registry->definition($resource);
        foreach ($definition['fields'] as $name => $field) {
            if (($field['type'] ?? null) === 'json' && isset($data[$name])) {
                $data[$name] = json_decode($data[$name], true, flags: JSON_THROW_ON_ERROR);
            }
            if (($field['rules'] ?? []) && in_array('boolean', $field['rules'], true) && isset($data[$name])) {
                $data[$name] = (bool) $data[$name];
            }
        }
        if (isset($data['content_json'])) {
            $this->structuredContent->assertValid($data['content_json']);
        }
        if ($model instanceof InternalLink) {
            if (! $data['source_type']::query()->whereKey($data['source_id'])->exists()) {
                throw ValidationException::withMessages(['source_id' => 'The selected source does not exist.']);
            }
            if (! $data['target_type']::query()->whereKey($data['target_id'])->exists()) {
                throw ValidationException::withMessages(['target_id' => 'The selected target does not exist.']);
            }
        }
        if ($model->isFillable('created_by') && ! $model->exists) {
            $data['created_by'] = $request->user()->getKey();
        }
        if ($model->isFillable('updated_by')) {
            $data['updated_by'] = $request->user()->getKey();
        }
        if ($model->isFillable('status')) {
            $data['status'] = $model->exists && $model->status !== 'published' ? $model->status : 'draft';
            if ($model->isFillable('published_at')) {
                $data['published_at'] = null;
            }
            if ($model->isFillable('published_by')) {
                $data['published_by'] = null;
            }
        }
        if ($model instanceof Calculator) {
            $data['status'] = 'draft';
            $data['indexing_status'] = 'noindex';
            $data['published_at'] = null;
            $data['published_by'] = null;
        }

        return $data;
    }

    /** @param array<string, mixed> $data */
    private function syncRelations(Model $model, array $data): void
    {
        if (! $model instanceof Calculator) {
            return;
        }
        $model->sources()->sync(collect($data['required_source_ids'] ?? [])->mapWithKeys(
            fn (int|string $id, int $index) => [(int) $id => ['is_required' => true, 'sort_order' => $index]],
        )->all());
        $model->ruleSets()->sync(collect($data['required_rule_set_ids'] ?? [])->mapWithKeys(
            fn (int|string $id) => [(int) $id => ['is_required' => true]],
        )->all());
        $model->materials()->sync(collect($data['material_ids'] ?? [])->mapWithKeys(
            fn (int|string $id) => [(int) $id => ['is_required' => false]],
        )->all());
    }

    private function find(string $resource, int $record): Model
    {
        return $this->registry->modelClass($resource)::query()->findOrFail($record);
    }

    private function assertEditable(Model $model): void
    {
        $hasPublishedDependants = match (true) {
            $model instanceof CalculatorCategory => $model->calculators()->published()->exists()
                || $model->guides()->published()->exists(),
            $model instanceof Source => $model->calculators()->published()->exists()
                || $model->ruleSets()->published()->exists()
                || $model->ruleSets()->whereHas('calculators', fn ($query) => $query->published())->exists()
                || $model->materials()->where('status', 'published')->exists()
                || $model->packages()->where('status', 'published')->exists(),
            $model instanceof CalculatorRuleSet => $model->calculators()->published()->exists(),
            $model instanceof Material => $model->calculators()->published()->exists()
                || $model->packages()->where('status', 'published')->exists(),
            default => false,
        };
        if ($hasPublishedDependants) {
            throw ValidationException::withMessages([
                'record' => 'Unpublish dependent content before changing this published dependency.',
            ]);
        }
    }
}
