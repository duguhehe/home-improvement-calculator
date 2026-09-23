@extends('layouts.app')

@section('title', 'Open private shared estimate | '.config('app.name'))
@section('robots', 'noindex, nofollow, noarchive')

@section('content')
<div class="shell project-shell" data-share-bootstrap data-exchange-url="{{ route('shares.exchange', $share) }}"><h1>Open read-only estimate</h1><p>This link grants temporary view-only access. The secret stays in the URL fragment until the browser exchanges it, then the URL is cleaned. Do not forward the link to someone you do not trust.</p><form hidden>@csrf</form><p data-share-status role="status">Checking the share link…</p></div>
@endsection
