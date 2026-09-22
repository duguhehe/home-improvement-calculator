@extends('layouts.admin')
@section('title', 'Audit event')
@section('content')
    <h1>Audit event #{{ $auditLog->id }}</h1>
    <dl class="admin-details"><dt>Action</dt><dd>{{ $auditLog->action }}</dd><dt>Entity</dt><dd>{{ $auditLog->entity_type }} #{{ $auditLog->entity_id }}</dd><dt>Time</dt><dd>{{ $auditLog->created_at }}</dd></dl>
    <h2>Before</h2><pre>{{ json_encode($auditLog->before_summary, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES) }}</pre>
    <h2>After</h2><pre>{{ json_encode($auditLog->after_summary, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES) }}</pre>
@endsection
