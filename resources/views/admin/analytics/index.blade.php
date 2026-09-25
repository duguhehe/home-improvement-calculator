@extends('layouts.admin')
@section('title', 'Aggregate funnel')
@section('content')
    <div class="admin-heading"><div><p class="eyebrow">Privacy-minimized analytics</p><h1>Aggregate project funnel</h1></div><a class="admin-button" href="{{ route('admin.analytics.export', request()->query()) }}">Export filtered CSV</a></div>
    <p>This report contains aggregate allowlisted events only. It contains no raw measurements, project names, share or owner tokens, full results, precise user trails, or arbitrary SQL access. Dates use the application timezone: {{ config('app.timezone') }}.</p>
    <form class="admin-form admin-filter-form" method="get" action="{{ route('admin.analytics.index') }}">
        <label for="analytics-from">From date</label><input id="analytics-from" type="date" name="from" value="{{ $filters['from'] }}">
        <label for="analytics-to">To date</label><input id="analytics-to" type="date" name="to" value="{{ $filters['to'] }}">
        <label for="analytics-category">Category</label><select id="analytics-category" name="category"><option value="">All categories</option>@foreach($categories as $key => $name)<option value="{{ $key }}" @selected($filters['category'] === $key)>{{ $name }}</option>@endforeach</select>
        <label for="analytics-calculator">Calculator</label><select id="analytics-calculator" name="calculator"><option value="">All calculators</option>@foreach($calculators as $key => $name)<option value="{{ $key }}" @selected($filters['calculator'] === $key)>{{ $name }}</option>@endforeach</select>
        <button type="submit">Apply filters</button>
    </form>
    <div class="admin-summary">
        @foreach([
            'calculator_view' => 'Calculator views',
            'calculation_started' => 'Calculations started',
            'calculation_succeeded' => 'Calculations succeeded',
            'calculation_validation_failed' => 'Validation failures',
            'project_item_added' => 'Project items added',
            'shopping_list_viewed' => 'Shopping lists viewed',
            'result_printed' => 'Results printed',
            'result_shared' => 'Results shared',
            'affiliate_link_clicked' => 'Affiliate clicks',
        ] as $key => $label)
            <article><strong>{{ $report['totals'][$key] ?? 0 }}</strong><span>{{ $label }}</span></article>
        @endforeach
    </div>
    <h2>Conversion ratios</h2>
    <ul>
        <li>Successful calculations / starts: {{ $report['ratios']['calculation_success_rate'] === null ? 'No denominator' : number_format($report['ratios']['calculation_success_rate'] * 100, 1).'%' }}</li>
        <li>Project additions / successful calculations: {{ $report['ratios']['project_add_rate'] === null ? 'No denominator' : number_format($report['ratios']['project_add_rate'] * 100, 1).'%' }}</li>
        <li>Shopping-list views / project additions: {{ $report['ratios']['shopping_view_rate'] === null ? 'No denominator' : number_format($report['ratios']['shopping_view_rate'] * 100, 1).'%' }}</li>
    </ul>
    <h2>Daily aggregate rows</h2>
    <div class="admin-table-wrap"><table><thead><tr><th>Date</th><th>Category</th><th>Calculator</th><th>Event</th><th>Total</th></tr></thead><tbody>
        @forelse($report['rows'] as $row)<tr><td>{{ $row->event_date }}</td><td>{{ $row->category_key ?: '—' }}</td><td>{{ $row->calculator_key ?: '—' }}</td><td>{{ $row->event_type }}</td><td>{{ $row->total }}</td></tr>@empty<tr><td colspan="5">No privacy-minimized events match these filters.</td></tr>@endforelse
    </tbody></table></div>
    <p>Retention baseline: {{ config('monetization.analytics.retention_days') }} days. The scheduled <code>analytics:prune</code> command removes older event rows.</p>
@endsection
