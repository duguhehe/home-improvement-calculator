@extends('layouts.app')

@section('title', 'Print '.$project->name.' | '.config('app.name'))
@section('robots', 'noindex, nofollow, noarchive')

@section('content')
<div class="shell project-shell project-print">
    <h1>{{ $project->name }}</h1>
    <p>Printed {{ now()->format('M j, Y') }} · Private project estimate · Verify site conditions and current product prices.</p>
    @foreach($project->items as $item)
        @php($saved = $item->currentSnapshot->payload_json)
        <section class="project-panel"><h2>{{ $item->name }} — {{ $item->calculator->title }}</h2><p>Calculated {{ $item->currentSnapshot->calculated_at->format('M j, Y') }} · {{ $saved['unitSystem'] }} · {{ $saved['formula']['key'] }} v{{ $saved['formula']['version'] }}</p><p>Calculator: {{ rtrim(config('app.url'), '/').$item->calculator->path }}</p>
            <h3>Inputs</h3><dl>@foreach($saved['rawInput'] as $key => $value)<dt>{{ str_replace('_', ' ', $key) }}</dt><dd>{{ is_scalar($value) ? $value : json_encode($value, JSON_UNESCAPED_UNICODE) }}</dd>@endforeach</dl>
            @foreach($saved['viewModel']['sections'] as $section)<h3>{{ $section['title'] }}</h3>@foreach($section['metrics'] as $metric)<p>{{ $metric['label'] }}: {{ $metric['value'] }} {{ $metric['unit'] }}</p>@endforeach @endforeach
            <h3>Assumptions and warnings</h3><ul>@foreach($saved['result']['assumptions'] as $assumption)<li>{{ $assumption }}</li>@endforeach @foreach($saved['result']['warnings'] as $warning)<li>{{ $warning['message'] }}</li>@endforeach</ul>
            <p>Definition {{ $saved['definition']['key'] }} v{{ $saved['definition']['version'] }} · {{ count($saved['result']['provenance']['rules']) }} rule reference(s) · {{ count($saved['result']['provenance']['materials']) }} material reference(s).</p>
        </section>
    @endforeach
    <section class="project-panel"><h2>Shopping list</h2>@if($shopping)<ul>@foreach($shopping->lines as $line)@php($data = $line->line_json)<li>{{ $data['label'] }}: {{ $data['displayRequired'] }} required, {{ $data['displayPurchased'] }} to purchase, {{ $data['displayCost'] }}; {{ $data['packageCount'] ?? 'no package count' }} package(s).</li>@endforeach</ul><p>Priced subtotals: {{ implode('; ', $shopping->summary_json['subtotalLabels'] ?? []) ?: 'None' }}. Unpriced lines: {{ $shopping->summary_json['unpricedCount'] }}.</p><p>Overall estimate: {{ $shopping->summary_json['overallLabel'] ?? 'Unavailable' }}</p>@else<p>Shopping list is not current; no consolidated estimate is shown.</p>@endif</section>
</div>
@endsection
