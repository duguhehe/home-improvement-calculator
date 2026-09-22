@extends('layouts.admin')
@section('title', $definition['label'])
@section('content')
    <div class="admin-heading"><div><h1>{{ $definition['label'] }}</h1><p>{{ $models->total() }} records</p></div>@can('edit-content')<a class="admin-button" href="{{ route('admin.resources.create', $resource) }}">Create record</a>@endcan</div>
    <div class="admin-table-wrap"><table><thead><tr><th>ID</th><th>Name</th><th>Status</th><th>Updated</th><th>Actions</th></tr></thead><tbody>
        @forelse($models as $model)<tr><td>{{ $model->getKey() }}</td><td>{{ $model->{$definition['title']} }}</td><td>{{ $model->status ?? ($model->is_active ? 'active' : 'inactive') }}</td><td>{{ $model->updated_at }}</td><td><a href="{{ route('admin.resources.edit', [$resource, $model]) }}">Edit</a>@if($resource === 'calculators') · <a href="{{ route('admin.calculators.preview', $model) }}">Preview</a>@elseif(in_array($resource, ['categories', 'guides'], true)) · <a href="{{ route('admin.resources.preview', [$resource, $model]) }}">Preview</a>@endif</td></tr>@empty<tr><td colspan="5">No records.</td></tr>@endforelse
    </tbody></table></div>{{ $models->links() }}
@endsection
