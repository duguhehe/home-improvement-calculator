<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('calculation_events', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('calculator_id')->nullable()->constrained()->nullOnDelete();
            $table->string('anonymous_session_id', 64)->nullable();
            $table->string('unit_system', 16)->nullable();
            $table->string('event_type', 80)->index();
            $table->string('schema_version', 20);
            $table->json('input_shape_json')->nullable();
            $table->json('result_summary_json')->nullable();
            $table->json('context_json')->nullable();
            $table->string('referrer_group', 32)->nullable();
            $table->char('country_code', 2)->nullable();
            $table->timestamps();
            $table->index(['created_at', 'event_type']);
            $table->index(['calculator_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('calculation_events');
    }
};
