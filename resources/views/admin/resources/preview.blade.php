@extends('layouts.admin')
@section('title', 'Editorial preview')
@section('content')
    <div class="preview-banner" role="status"><strong>Editorial preview</strong> — this {{ $resource === 'guides' ? 'guide' : 'category' }} is not a public page. Status: {{ $model->status }}.</div>
    <h1>{{ $model->title ?? $model->name }}</h1>
    <p>{{ $model->excerpt ?? $model->summary }}</p>
    <x-cms.structured-content :content="$model->content_json" />
    <a class="admin-button" href="{{ route('admin.resources.edit', [$resource, $model]) }}">Return to editor</a>
@endsection
