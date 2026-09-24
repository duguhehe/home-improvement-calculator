<?php

namespace App\Http\Controllers;

use App\Models\Redirect;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class RedirectController extends Controller
{
    public function __invoke(Request $request): RedirectResponse|Response
    {
        $path = '/'.trim($request->path(), '/');
        $redirect = Redirect::query()->where('source_path', $path)->where('is_active', true)->first();
        if ($redirect === null) {
            if (in_array($path, config('seo.gone_paths'), true)) {
                return response()->view('errors.410', status: 410)->header('X-Robots-Tag', 'noindex, nofollow, noarchive');
            }
            abort(404);
        }
        Redirect::query()->whereKey($redirect->getKey())->increment('hit_count');

        return redirect($redirect->destination_path, $redirect->http_status);
    }
}
