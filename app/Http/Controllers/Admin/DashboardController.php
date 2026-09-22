<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Calculator;
use Illuminate\View\View;

class DashboardController extends Controller
{
    public function __invoke(): View
    {
        return view('admin.dashboard', [
            'calculatorCounts' => Calculator::query()->selectRaw('status, count(*) as total')->groupBy('status')->pluck('total', 'status'),
            'recentAuditLogs' => AuditLog::query()->latest('id')->limit(8)->get(),
        ]);
    }
}
