<?php

namespace App\Http\Controllers;

use App\Models\Calculator;
use Illuminate\Http\Response;

class SitemapController extends Controller
{
    public function __invoke(): Response
    {
        $calculators = Calculator::query()
            ->published()
            ->where('indexing_status', 'index')
            ->orderBy('path')
            ->get(['path', 'updated_at']);

        return response()
            ->view('sitemap', ['calculators' => $calculators])
            ->header('Content-Type', 'application/xml; charset=UTF-8');
    }
}
