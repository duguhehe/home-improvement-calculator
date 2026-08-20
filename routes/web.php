<?php

use App\Http\Controllers\HealthController;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
})->name('home');

Route::get('/health', HealthController::class)->name('health');

if (app()->environment(['local', 'testing'])) {
    Route::get('/__dev/calculator-preview', function () {
        return response()
            ->view('dev.calculator-preview')
            ->header('X-Robots-Tag', 'noindex, nofollow, noarchive');
    })->name('dev.calculator-preview');
}
