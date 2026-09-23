@extends('layouts.app')

@section('title', 'Private projects | '.config('app.name'))
@section('robots', 'noindex, nofollow, noarchive')

@section('content')
<div class="shell project-shell">
    <p class="eyebrow">Private workspace</p>
    <h1>Your projects</h1>
    <p>Save calculator estimates without creating an account. Projects remain available only while this browser keeps its secure owner cookie. Clearing cookies removes your ability to recover them.</p>
    @if(session('status')) <p role="status" class="project-status">{{ session('status') }}</p> @endif
    @if($errors->any())
        <div class="calculator-error-summary" role="alert" tabindex="-1"><p>Please correct the following:</p><ul>@foreach($errors->all() as $error)<li>{{ $error }}</li>@endforeach</ul></div>
    @endif
    <section class="project-panel" aria-labelledby="create-project-title">
        <h2 id="create-project-title">Create a project</h2>
        <form method="post" action="{{ route('projects.store') }}">
            @csrf
            <label for="project-name">Project name</label>
            <input class="calculator-control" id="project-name" name="name" maxlength="120" required value="{{ old('name') }}">
            <label for="project-unit-system">Preferred unit system</label>
            <select class="calculator-control" id="project-unit-system" name="unit_system"><option value="imperial">Imperial</option><option value="metric">Metric</option></select>
            <button class="button" type="submit">Create private project</button>
        </form>
    </section>
    <section class="project-panel" aria-labelledby="saved-projects-title">
        <h2 id="saved-projects-title">Saved projects</h2>
        @forelse($projects as $project)
            <article class="project-list-card"><h3><a href="{{ route('projects.show', $project) }}">{{ $project->name }}</a></h3><p>Last updated {{ $project->updated_at->format('M j, Y') }} · {{ $project->unit_system }}</p></article>
        @empty
            <p>No projects in this browser yet. Calculate with any of the four tools and add its result here.</p>
        @endforelse
    </section>
</div>
@endsection
