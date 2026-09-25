@extends('layouts.admin')
@section('title', ($model ? 'Edit ' : 'Create ').$definition['label'])
@section('content')
    <h1>{{ $model ? 'Edit' : 'Create' }} {{ strtolower($definition['label']) }}</h1>
    <form class="admin-form admin-form-wide" method="POST" action="{{ $model ? route('admin.resources.update', [$resource, $model]) : route('admin.resources.store', $resource) }}">
        @csrf @if($model) @method('PUT') @endif
        @foreach($definition['fields'] as $name => $field)
            @php
                $relationDefaults = match($name) {
                    'required_source_ids' => $model instanceof App\Models\Calculator ? $model->sources()->wherePivot('is_required', true)->pluck('sources.id')->all() : null,
                    'required_rule_set_ids' => $model instanceof App\Models\Calculator ? $model->ruleSets()->wherePivot('is_required', true)->pluck('calculator_rule_sets.id')->all() : null,
                    'material_ids' => $model instanceof App\Models\Calculator ? $model->materials()->pluck('materials.id')->all() : null,
                    default => null,
                };
                $value = old($name, $relationDefaults ?? $model?->{$name} ?? ($name === 'status' ? 'draft' : null));
                if (($field['type'] ?? null) === 'json' && is_array($value)) $value = json_encode($value, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
                if (($field['type'] ?? null) === 'date' && $value instanceof DateTimeInterface) $value = $value->format('Y-m-d');
            @endphp
            <label for="field-{{ $name }}">{{ $field['label'] }}</label>
            @if($name === 'status')
                <input type="hidden" name="status" value="{{ $value }}">
                <output id="field-status">{{ ucfirst($value) }}</output>
            @elseif(($field['type'] ?? null) === 'textarea' || ($field['type'] ?? null) === 'json')
                <textarea id="field-{{ $name }}" name="{{ $name }}" rows="{{ ($field['type'] ?? null) === 'json' ? 12 : 4 }}" @if($errors->has($name)) aria-invalid="true" aria-describedby="error-{{ $name }}" @endif>{{ $value }}</textarea>
            @elseif(($field['type'] ?? null) === 'select')
                <select id="field-{{ $name }}" name="{{ $name }}" @if($errors->has($name)) aria-invalid="true" aria-describedby="error-{{ $name }}" @endif>@if(in_array('nullable', $field['rules'] ?? [], true))<option value="">None</option>@endif @foreach($options[$name] as $optionValue => $optionLabel)<option value="{{ $optionValue }}" @selected((string)$value === (string)$optionValue)>{{ $optionLabel }}</option>@endforeach</select>
            @elseif(($field['type'] ?? null) === 'multiselect')
                <select id="field-{{ $name }}" name="{{ $name }}[]" multiple size="6" @if($errors->has($name)) aria-invalid="true" aria-describedby="error-{{ $name }}" @endif>@foreach($options[$name] as $optionValue => $optionLabel)<option value="{{ $optionValue }}" @selected(in_array((string)$optionValue, array_map('strval', (array)$value), true))>{{ $optionLabel }}</option>@endforeach</select>
            @else
                <input id="field-{{ $name }}" name="{{ $name }}" type="{{ $field['type'] ?? 'text' }}" @if(isset($field['step'])) step="{{ $field['step'] }}" @endif value="{{ $value }}" @if($errors->has($name)) aria-invalid="true" aria-describedby="error-{{ $name }}" @endif>
            @endif
            @error($name)<p id="error-{{ $name }}" class="field-error">{{ $message }}</p>@enderror
        @endforeach
        <button type="submit">{{ $model ? 'Save changes' : 'Create record' }}</button>
    </form>
    @if($model)
        <div class="admin-actions">
            @if(in_array($resource, ['categories', 'guides'], true))
                <a class="admin-button" href="{{ route('admin.resources.preview', [$resource, $model]) }}">Preview draft content</a>
            @endif
            @if($resource === 'calculators')
                <a class="admin-button" href="{{ route('admin.calculators.preview', $model) }}">Preview</a>
                @can('publish-content')
                    @if($model->status === 'published')<form method="POST" action="{{ route('admin.calculators.unpublish', $model) }}">@csrf<label class="admin-confirm"><input type="checkbox" name="confirm" value="1" required> Confirm public withdrawal</label><button type="submit">Unpublish</button></form>@else<form method="POST" action="{{ route('admin.calculators.publish', $model) }}">@csrf<button type="submit">Publish</button></form>@endif
                    <form method="POST" action="{{ route('admin.calculators.archive', $model) }}">@csrf<label class="admin-confirm"><input type="checkbox" name="confirm" value="1" required> Confirm archive</label><button type="submit">Archive</button></form>
                @endcan
            @elseif($model->isFillable('status'))
                @can('publish-content')
                    @if($model->status === 'published')
                        <form method="POST" action="{{ route('admin.resources.transition', [$resource, $model, 'unpublish']) }}">@csrf<label class="admin-confirm"><input type="checkbox" name="confirm" value="1" required> Confirm withdrawal</label><button type="submit">Unpublish</button></form>
                    @else
                        <form method="POST" action="{{ route('admin.resources.transition', [$resource, $model, 'publish']) }}">@csrf<button type="submit">Publish</button></form>
                    @endif
                    <form method="POST" action="{{ route('admin.resources.transition', [$resource, $model, 'archive']) }}">@csrf<label class="admin-confirm"><input type="checkbox" name="confirm" value="1" required> Confirm archive</label><button type="submit">Archive</button></form>
                @endcan
            @endif
            <form method="POST" action="{{ route('admin.resources.destroy', [$resource, $model]) }}">@csrf @method('DELETE')<label class="admin-confirm"><input type="checkbox" name="confirm" value="1" required> Confirm removal</label><button class="admin-danger" type="submit">Delete or deactivate</button></form>
        </div>
    @endif
@endsection
