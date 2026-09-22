@extends('layouts.admin')
@section('title', 'Admin sign in')
@section('content')
    <section class="admin-card admin-login">
        <h1>Administration sign in</h1>
        <p>Use an authorized editorial account. Access attempts are rate limited.</p>
        <form method="POST" action="{{ route('admin.login.store') }}" class="admin-form">
            @csrf
            <label>Email <input name="email" type="email" autocomplete="username" required value="{{ old('email') }}"></label>
            <label>Password <input name="password" type="password" autocomplete="current-password" required></label>
            <button type="submit">Sign in</button>
        </form>
    </section>
@endsection
