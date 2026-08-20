@include('errors.minimal', [
    'status' => 500,
    'title' => 'Something went wrong',
    'message' => 'The request could not be completed. Please try again shortly.',
])
