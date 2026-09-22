@extends('layouts.admin')
@section('title', 'Dashboard')
@section('content')
    <h1>CMS dashboard</h1>
    <p>Manage editorial records and publish calculators only after code-manifest validation succeeds.</p>
    <div class="admin-summary">
        @forelse($calculatorCounts as $status => $total)<article><strong>{{ $total }}</strong><span>{{ ucfirst($status) }} calculators</span></article>@empty<article>No calculators</article>@endforelse
    </div>
    <h2>Recent audit events</h2>
    <div class="admin-table-wrap"><table><thead><tr><th>Time</th><th>Action</th><th>Entity</th></tr></thead><tbody>
        @forelse($recentAuditLogs as $log)<tr><td>{{ $log->created_at }}</td><td>{{ $log->action }}</td><td>{{ $log->entity_type }} #{{ $log->entity_id }}</td></tr>@empty<tr><td colspan="3">No events recorded.</td></tr>@endforelse
    </tbody></table></div>
@endsection
