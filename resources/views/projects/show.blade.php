@extends('layouts.app')

@section('title', $project->name.' | '.config('app.name'))
@section('robots', 'noindex, nofollow, noarchive')

@section('content')
<div class="shell project-shell" @unless($readOnly) data-project-page data-project-revision="{{ $project->revision }}" data-shopping-url="{{ route('projects.shopping.store', $project) }}" data-reorder-url="{{ route('projects.items.reorder', $project) }}" data-share-url="{{ route('projects.shares.store', $project) }}" @endunless>
    <p class="eyebrow">{{ $readOnly ? 'Read-only shared estimate' : 'Private project' }}</p>
    <h1>{{ $project->name }}</h1>
    <p>Material quantities and costs are estimates. Verify measurements, product specifications, local requirements, and current supplier prices.</p>
    @unless($readOnly)
        <p>This anonymous project depends on this browser's secure owner cookie. Clearing cookies prevents recovery. Shared links grant view-only access and can be revoked.</p>
        <a href="{{ route('projects.index') }}">All projects</a>
        <div class="project-panel">
            <h2>Project settings</h2>
            <form method="post" action="{{ route('projects.update', $project) }}">@csrf @method('PATCH')<label for="project-rename">Project name</label><input class="calculator-control" id="project-rename" name="name" maxlength="120" required value="{{ $project->name }}"><button class="button" type="submit">Rename project</button></form>
        </div>
    @endunless
    @if(session('status')) <p role="status" class="project-status">{{ session('status') }}</p> @endif
    @if($errors->any()) <div class="calculator-error-summary" role="alert" tabindex="-1" data-error-summary><p>Please correct the following:</p><ul>@foreach($errors->all() as $error)<li>{{ $error }}</li>@endforeach</ul></div> @endif
    <div id="project-feedback" data-project-status role="status" aria-live="polite" tabindex="-1"></div>
    @unless($readOnly)<script type="application/json" id="project-source-selections" nonce="{{ Vite::cspNonce() }}">{!! json_encode($shopping?->summary_json['sourceSelections'] ?? [], JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_THROW_ON_ERROR) !!}</script>@endunless
    <section class="project-panel" aria-labelledby="project-items-title">
        <h2 id="project-items-title">Calculator items</h2>
        @forelse($project->items as $item)
            @php($saved = $item->currentSnapshot->payload_json)
            <article class="project-item" data-project-item="{{ $item->id }}" @unless($readOnly) data-snapshot-url="{{ route('projects.items.snapshot', [$project, $item]) }}" @endunless>
                <h3>{{ $item->name }}</h3>
                <p>{{ $item->calculator->title }} · Calculated {{ $item->currentSnapshot->calculated_at->format('M j, Y H:i') }} · Formula {{ $saved['formula']['key'] }} v{{ $saved['formula']['version'] }}</p>
                @if($saved['manifest']['digest'] !== app(\App\Services\CalculatorManifestService::class)->load()['digest'])<p class="project-caution">Calculated with an earlier code or rule version. This saved result is unchanged until you explicitly recalculate and confirm.</p>@endif
                <div class="project-metrics">@foreach($saved['viewModel']['sections'] as $section)<div><h4>{{ $section['title'] }}</h4>@foreach($section['metrics'] as $metric)<p>{{ $metric['label'] }}: <strong>{{ $metric['value'] }} {{ $metric['unit'] }}</strong></p>@endforeach</div>@endforeach</div>
                <details><summary>Inputs, assumptions, warnings, and provenance</summary>
                    <dl>@foreach($saved['rawInput'] as $key => $value)<dt>{{ str_replace('_', ' ', $key) }}</dt><dd>{{ is_scalar($value) ? $value : json_encode($value, JSON_UNESCAPED_UNICODE) }}</dd>@endforeach</dl>
                    <h4>Assumptions</h4><ul>@foreach($saved['result']['assumptions'] as $assumption)<li>{{ $assumption }}</li>@endforeach</ul>
                    <h4>Warnings</h4><ul>@foreach($saved['result']['warnings'] as $warning)<li>{{ $warning['message'] }}</li>@endforeach</ul>
                    <p>Definition {{ $saved['definition']['key'] }} v{{ $saved['definition']['version'] }} · Manifest {{ $saved['manifest']['schemaVersion'] }}</p>
                </details>
                @unless($readOnly)
                    <div class="project-actions"><a class="button" href="{{ route('projects.items.edit', [$project, $item]) }}">Edit and compare result</a><button type="button" data-move="up" data-item-id="{{ $item->id }}">Move up</button><button type="button" data-move="down" data-item-id="{{ $item->id }}">Move down</button></div>
                    <form method="post" action="{{ route('projects.items.update', [$project, $item]) }}">@csrf @method('PATCH')<label for="rename-{{ $item->id }}">Rename item</label><input class="calculator-control" id="rename-{{ $item->id }}" name="name" maxlength="120" value="{{ $item->name }}" required><button type="submit">Save item name</button></form>
                    <form method="post" action="{{ route('projects.items.destroy', [$project, $item]) }}">@csrf @method('DELETE')<label for="remove-{{ $item->id }}">Type item name to remove</label><input class="calculator-control" id="remove-{{ $item->id }}" name="confirmation" autocomplete="off" required><button type="submit">Remove item</button></form>
                @endunless
            </article>
        @empty <p>No saved results yet. Open a calculator, calculate, and choose Add to Project.</p> @endforelse
    </section>
    <section class="project-panel" aria-labelledby="shopping-title">
        <h2 id="shopping-title">Consolidated shopping list</h2>
        @if($shopping)
            <p>Version {{ $shopping->version }} · Sources: {{ count($shopping->source_snapshot_ids_json) }} current item snapshots.</p>
            <ul class="project-shopping-list">@foreach($shopping->lines as $line)@php($data = $line->line_json)<li><strong>{{ $data['label'] }}</strong> — {{ $data['displayRequired'] }} required; {{ $data['displayPurchased'] }} to purchase; {{ $data['displayCost'] }}. @if($data['packageCount'] ?? null){{ $data['packageCount'] }} packages.@endif <small>From {{ count($data['sourceSnapshotIds']) }} snapshot(s). {{ $data['specification'] }}</small></li>@endforeach</ul>
            <p>Priced subtotals: {{ implode('; ', $shopping->summary_json['subtotalLabels'] ?? []) ?: 'None' }}. Unpriced lines: {{ $shopping->summary_json['unpricedCount'] }}.</p>
            <p><strong>Overall estimate: {{ $shopping->summary_json['overallLabel'] ?? 'Unavailable' }}</strong></p>
        @else <p class="project-caution">Shopping list is not current. Generate a new version from the saved snapshots; the previous version is retained.</p> @endif
        @unless($readOnly)<div data-shopping-controls><button class="button" type="button" data-refresh-shopping>Generate current shopping list</button><p>Products with only a generic calculator label are kept separate. Confirm a matching product identity and specification before combining lines. Prices are optional.</p></div>@endunless
    </section>
    @unless($readOnly)
        <section class="project-panel"><h2>Print and share</h2><a class="button" data-print-project href="{{ route('projects.print', $project) }}">Print estimate</a><button class="button" type="button" data-create-share>Create read-only link</button><div data-share-result role="status" aria-live="polite"></div>
            @foreach($project->shares as $share)<div class="project-share-row"><span>Share created {{ $share->created_at->format('M j, Y') }} — secret is not recoverable</span><button type="button" data-revoke-share="{{ $share->id }}" data-revoke-url="{{ route('projects.shares.destroy', [$project, $share]) }}">Revoke share</button></div>@endforeach
        </section>
        <section class="project-panel"><h2>Delete project</h2><form method="post" action="{{ route('projects.destroy', $project) }}">@csrf @method('DELETE')<label for="delete-project-confirm">Type project name to delete all its private records</label><input class="calculator-control" id="delete-project-confirm" name="confirmation" autocomplete="off" required><button type="submit">Delete project</button></form></section>
    @endunless
</div>
@endsection
