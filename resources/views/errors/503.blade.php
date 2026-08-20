@include('errors.minimal', [
    'status' => 503,
    'title' => 'Temporarily unavailable',
    'message' => 'The service is undergoing maintenance. Please try again shortly.',
])
