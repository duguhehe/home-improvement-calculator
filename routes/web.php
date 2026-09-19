<?php

use App\Http\Controllers\DrywallScrewController;
use App\Http\Controllers\FencePostSpacingController;
use App\Http\Controllers\FlooringBoxController;
use App\Http\Controllers\HealthController;
use App\Http\Controllers\PaverBaseController;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
})->name('home');

Route::get('/health', HealthController::class)->name('health');

Route::get('/fence/fence-post-spacing-calculator/', FencePostSpacingController::class)
    ->name('calculators.fence-post-spacing');

Route::get('/flooring/flooring-box-calculator/', FlooringBoxController::class)
    ->name('calculators.flooring-box');

Route::get('/drywall/drywall-screw-calculator/', DrywallScrewController::class)
    ->name('calculators.drywall-screw');

Route::get('/pavers/paver-base-calculator/', PaverBaseController::class)
    ->name('calculators.paver-base');

if (app()->environment(['local', 'testing'])) {
    Route::get('/__dev/calculator-preview', function () {
        return response()
            ->view('dev.calculator-preview')
            ->header('X-Robots-Tag', 'noindex, nofollow, noarchive');
    })->name('dev.calculator-preview');
}
