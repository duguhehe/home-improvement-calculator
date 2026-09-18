<?php

namespace App\Http\Controllers;

use Illuminate\Contracts\View\View;

class DrywallScrewController extends Controller
{
    public function __invoke(): View
    {
        return view('calculators.drywall-screw');
    }
}
