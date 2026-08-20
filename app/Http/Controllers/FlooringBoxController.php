<?php

namespace App\Http\Controllers;

use Illuminate\Contracts\View\View;

class FlooringBoxController extends Controller
{
    public function __invoke(): View
    {
        return view('calculators.flooring-box');
    }
}
