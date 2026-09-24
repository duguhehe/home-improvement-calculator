<?php

namespace App\Http\Controllers;

use App\Services\Seo\StructuredDataService;
use Illuminate\Http\Response;

class RobotsController extends Controller
{
    public function __invoke(StructuredDataService $structuredData): Response
    {
        $lines = ['User-agent: *', 'Allow: /'];
        foreach (config('seo.private_prefixes') as $prefix) {
            $lines[] = 'Disallow: '.rtrim($prefix, '/').'/';
        }
        $lines[] = 'Sitemap: '.$structuredData->absolute('/sitemap.xml');

        return response(implode("\n", $lines)."\n", 200, ['Content-Type' => 'text/plain; charset=UTF-8']);
    }
}
