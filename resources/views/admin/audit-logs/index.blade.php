@extends('layouts.admin')
@section('title', 'Audit log')
@section('content')
    <h1>Append-only audit log</h1><p>Audit events are read-only and redact credential-like fields.</p>
    <div class="admin-table-wrap"><table><thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Entity</th><th></th></tr></thead><tbody>
        @foreach($logs as $log)<tr><td>{{ $log->created_at }}</td><td>{{ $log->actor?->email ?? 'System' }}</td><td>{{ $log->action }}</td><td>{{ $log->entity_type }} #{{ $log->entity_id }}</td><td><a href="{{ route('admin.audit-logs.show', $log) }}">View</a></td></tr>@endforeach
    </tbody></table></div>{{ $logs->links() }}
@endsection
