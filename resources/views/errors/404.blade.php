@include('errors.minimal', [
    'status' => 404,
    'title' => 'Page not found',
    'message' => 'The page you requested may have moved or does not exist.',
])
