@props(['content'])

@foreach(($content['blocks'] ?? []) as $block)
    @if($block['type'] === 'paragraph')
        <section class="calculator-content-section"><div class="shell"><p>{{ $block['text'] }}</p></div></section>
    @elseif($block['type'] === 'notice')
        <section class="calculator-content-section"><div class="shell"><aside class="content-callout"><h2>{{ $block['heading'] }}</h2><p>{{ $block['text'] }}</p></aside></div></section>
    @elseif($block['type'] === 'steps')
        <section class="calculator-content-section"><div class="shell"><article>@isset($block['eyebrow'])<p class="eyebrow">{{ $block['eyebrow'] }}</p>@endisset<h2>{{ $block['heading'] }}</h2><ol class="content-steps">@foreach($block['items'] as $item)<li>{{ $item }}</li>@endforeach</ol></article></div></section>
    @elseif($block['type'] === 'section')
        <section class="calculator-content-section"><div class="shell"><article>@isset($block['eyebrow'])<p class="eyebrow">{{ $block['eyebrow'] }}</p>@endisset<h2>{{ $block['heading'] }}</h2>@foreach(($block['paragraphs'] ?? []) as $paragraph)<p>{{ $paragraph }}</p>@endforeach @if(!empty($block['items']))<ul class="content-list">@foreach($block['items'] as $item)<li>{{ $item }}</li>@endforeach</ul>@endif</article></div></section>
    @elseif($block['type'] === 'source')
        <section class="calculator-content-section"><div class="shell"><article><p class="eyebrow">Source</p><h2>{{ $block['heading'] }}</h2><p>{{ $block['text'] }}</p><p><a href="{{ $block['link']['url'] }}" rel="noopener noreferrer">{{ $block['link']['label'] }}</a></p></article></div></section>
    @elseif($block['type'] === 'diagram')
        <section class="calculator-content-section"><div class="shell"><figure class="guide-diagram guide-diagram--{{ $block['variant'] }}" aria-labelledby="diagram-{{ $loop->index }}-title diagram-{{ $loop->index }}-caption"><h2 id="diagram-{{ $loop->index }}-title">{{ $block['heading'] }}</h2><ol class="guide-diagram-track">@foreach($block['labels'] as $label)<li><span aria-hidden="true">{{ str_pad((string) $loop->iteration, 2, '0', STR_PAD_LEFT) }}</span><strong>{{ $label }}</strong></li>@endforeach</ol><figcaption id="diagram-{{ $loop->index }}-caption">{{ $block['caption'] }}</figcaption></figure></div></section>
    @endif
@endforeach
