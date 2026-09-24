@props(['items'])

<nav class="breadcrumb" aria-label="Breadcrumb">
    <ol>
        @foreach($items as $item)
            <li @if($loop->last) aria-current="page" @endif>
                @if($loop->last)
                    {{ $item['name'] }}
                @else
                    <a href="{{ $item['path'] }}">{{ $item['name'] }}</a>
                @endif
            </li>
        @endforeach
    </ol>
</nav>
