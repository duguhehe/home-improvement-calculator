<?php

namespace App\Http\Controllers;

use Illuminate\Contracts\View\View;

class FencePostSpacingController extends Controller
{
    public function __invoke(): View
    {
        return view('calculators.fence-post-spacing');
    }
}
