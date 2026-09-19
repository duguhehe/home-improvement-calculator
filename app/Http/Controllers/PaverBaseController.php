<?php

namespace App\Http\Controllers;

use Illuminate\Contracts\View\View;

class PaverBaseController extends Controller
{
    public function __invoke(): View
    {
        return view('calculators.paver-base');
    }
}
