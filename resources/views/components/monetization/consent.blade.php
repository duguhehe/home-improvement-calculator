@php
    $optionalFeaturesConfigured = !config('monetization.kill_switch') && (
        config('monetization.analytics.mode') !== 'disabled' ||
        config('monetization.affiliate.mode') !== 'disabled' ||
        config('monetization.ads.mode') !== 'disabled'
    );
@endphp
<div
    data-consent-root
    data-consent-active="{{ $optionalFeaturesConfigured ? 'true' : 'false' }}"
    data-policy-version="{{ config('monetization.consent.policy_version') }}"
    data-storage-key="{{ config('monetization.consent.browser_storage_name') }}"
    data-performance-evidence="{{ app()->environment(['local', 'testing']) ? 'true' : 'false' }}"
    data-analytics-mode="{{ config('monetization.analytics.mode') }}"
    data-analytics-endpoint="{{ route('analytics.events') }}"
    data-advertising-mode="{{ config('monetization.ads.mode') }}"
    data-affiliate-mode="{{ config('monetization.affiliate.mode') }}"
    data-kill-switch="{{ config('monetization.kill_switch') ? 'true' : 'false' }}"
>
    <section class="consent-panel" id="privacy-choices-panel" data-consent-panel role="region" aria-labelledby="consent-title" aria-describedby="consent-description" hidden>
        <div>
            <p class="eyebrow">Privacy choices</p>
            <h2 id="consent-title">Optional analytics and commercial features</h2>
            <p id="consent-description">Necessary calculator, Project, print, and share features work without optional tracking. Optional analytics stores only allowlisted event categories—never measurements, project contents, free text, tokens, or personal details. Advertising and affiliate integrations remain provider-neutral and disabled unless explicitly configured.</p>
            <p>Final legal wording and jurisdictions are pending product-owner confirmation; the current default is conservative.</p>
        </div>
        <div class="consent-actions" role="group" aria-label="Optional privacy choices">
            <button type="button" class="button" data-consent-accept>Accept optional</button>
            <button type="button" class="button button-secondary" data-consent-reject>Reject optional</button>
        </div>
    </section>
    <button type="button" class="consent-manage" data-consent-manage aria-controls="privacy-choices-panel" aria-expanded="false" @unless($optionalFeaturesConfigured) hidden @endunless>Privacy choices</button>
</div>
