<?php

namespace App\Http\Controllers;

use App\Models\Redirect;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class RedirectController extends Controller
{
    public function __invoke(Request $request): RedirectResponse
    {
        $path = '/'.trim($request->path(), '/');
        $redirect = Redirect::query()->where('source_path', $path)->where('is_active', true)->firstOrFail();
        Redirect::query()->whereKey($redirect->getKey())->increment('hit_count');

        return redirect($redirect->destination_path, $redirect->http_status);
    }
}
