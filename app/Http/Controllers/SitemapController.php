<?php

namespace App\Http\Controllers;

use App\Services\Seo\SeoLaunchService;
use Illuminate\Http\Response;

class SitemapController extends Controller
{
    public function __invoke(SeoLaunchService $seo): Response
    {
        return response()
            ->view('sitemap', ['entries' => $seo->indexableEntries()])
            ->header('Content-Type', 'application/xml; charset=UTF-8');
    }
}
