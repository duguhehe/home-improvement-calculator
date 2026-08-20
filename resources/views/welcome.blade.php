@extends('layouts.app')

@section('content')
    <section class="hero">
        <div class="shell hero-grid">
            <div class="hero-copy">
                <p class="eyebrow">Home improvement, measured clearly</p>
                <h1>Turn project measurements into a practical materials plan.</h1>
                <p class="hero-lede">Plan materials, quantities and costs for your home improvement project.</p>

                <div class="foundation-note" role="note">
                    <span class="foundation-note-mark" aria-hidden="true"></span>
                    <p>The calculator workspace is being prepared. No project inputs are collected at this stage.</p>
                </div>
            </div>

            <div class="measure-card" aria-label="Planning workflow">
                <div class="measure-card-topline">
                    <span>Project plan</span>
                    <span aria-hidden="true">01 / 04</span>
                </div>

                <ol class="workflow-list">
                    <li>
                        <span class="workflow-number">01</span>
                        <div><strong>Measure</strong><span>Capture the dimensions that define the job.</span></div>
                    </li>
                    <li>
                        <span class="workflow-number">02</span>
                        <div><strong>Calculate</strong><span>Apply a clear, tested estimation method.</span></div>
                    </li>
                    <li>
                        <span class="workflow-number">03</span>
                        <div><strong>Plan materials</strong><span>Separate what the project needs from what to buy.</span></div>
                    </li>
                    <li>
                        <span class="workflow-number">04</span>
                        <div><strong>Estimate cost</strong><span>Build a practical shopping and budget view.</span></div>
                    </li>
                </ol>

                <div class="measure-rule" aria-hidden="true">
                    @foreach (range(0, 12) as $tick)
                        <span class="{{ $tick % 4 === 0 ? 'is-major' : '' }}"></span>
                    @endforeach
                </div>
            </div>
        </div>
    </section>

    <section class="principles-section" aria-labelledby="principles-title">
        <div class="shell">
            <div class="section-heading">
                <p class="eyebrow">A dependable foundation</p>
                <h2 id="principles-title">Designed around the way projects actually move.</h2>
            </div>

            <div class="principles-grid">
                <article>
                    <span>01</span>
                    <h3>Clear assumptions</h3>
                    <p>Every estimate will show the method, inputs, and practical limits behind the result.</p>
                </article>
                <article>
                    <span>02</span>
                    <h3>Real purchase quantities</h3>
                    <p>Required material and whole-package purchase amounts will stay visibly distinct.</p>
                </article>
                <article>
                    <span>03</span>
                    <h3>Built for the jobsite</h3>
                    <p>The interface begins at a 360-pixel mobile viewport and remains useful on larger screens.</p>
                </article>
            </div>
        </div>
    </section>
@endsection
