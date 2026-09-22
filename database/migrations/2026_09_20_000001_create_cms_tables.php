<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('calculator_categories', function (Blueprint $table) {
            $table->id();
            $table->string('key')->unique();
            $table->string('name');
            $table->string('slug')->unique();
            $table->text('summary');
            $table->string('content_schema_version')->default('1.0.0');
            $table->json('content_json');
            $table->string('seo_title');
            $table->string('meta_description', 320);
            $table->string('status', 20)->default('draft')->index();
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamp('published_at')->nullable()->index();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('published_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('sources', function (Blueprint $table) {
            $table->id();
            $table->string('key')->unique();
            $table->string('publisher');
            $table->string('title');
            $table->text('citation');
            $table->string('source_type', 80);
            $table->string('jurisdiction')->nullable();
            $table->text('source_url')->nullable();
            $table->date('retrieved_at')->nullable();
            $table->date('effective_at')->nullable();
            $table->string('version', 40);
            $table->text('applicability');
            $table->json('limitations_json');
            $table->string('status', 20)->default('draft')->index();
            $table->boolean('is_active')->default(true)->index();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('published_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('published_at')->nullable();
            $table->timestamps();
        });

        Schema::create('calculators', function (Blueprint $table) {
            $table->id();
            $table->foreignId('calculator_category_id')->constrained()->restrictOnDelete();
            $table->string('key')->unique();
            $table->string('title');
            $table->string('slug')->unique();
            $table->string('path')->unique();
            $table->text('short_description');
            $table->string('definition_key')->unique();
            $table->string('definition_version', 40);
            $table->string('formula_key');
            $table->string('formula_version', 40);
            $table->string('default_unit_system', 20);
            $table->json('supported_unit_systems');
            $table->string('content_schema_version')->default('1.0.0');
            $table->json('content_json');
            $table->string('status', 20)->default('draft')->index();
            $table->string('indexing_status', 20)->default('noindex')->index();
            $table->string('seo_title');
            $table->string('meta_description', 320);
            $table->string('h1');
            $table->string('seed_version', 40)->nullable();
            $table->string('seed_payload_hash', 64)->nullable();
            $table->timestamp('published_at')->nullable()->index();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('published_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->index(['formula_key', 'formula_version']);
            $table->index(['status', 'indexing_status']);
        });

        Schema::create('guides', function (Blueprint $table) {
            $table->id();
            $table->foreignId('calculator_category_id')->nullable()->constrained()->nullOnDelete();
            $table->string('key')->unique();
            $table->string('title');
            $table->string('slug')->unique();
            $table->string('path')->unique();
            $table->text('excerpt');
            $table->string('content_schema_version')->default('1.0.0');
            $table->json('content_json');
            $table->string('seo_title');
            $table->string('meta_description', 320);
            $table->string('status', 20)->default('draft')->index();
            $table->string('indexing_status', 20)->default('noindex')->index();
            $table->timestamp('published_at')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('published_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('materials', function (Blueprint $table) {
            $table->id();
            $table->string('key')->unique();
            $table->string('name');
            $table->string('category');
            $table->string('base_unit', 40);
            $table->decimal('default_density_kg_m3', 12, 4)->nullable();
            $table->json('attributes_json');
            $table->string('status', 20)->default('draft')->index();
            $table->boolean('is_active')->default(true)->index();
            $table->foreignId('source_id')->nullable()->constrained('sources')->restrictOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('material_packages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('material_id')->constrained()->restrictOnDelete();
            $table->foreignId('source_id')->nullable()->constrained('sources')->restrictOnDelete();
            $table->string('key')->unique();
            $table->string('name');
            $table->decimal('quantity_si', 18, 8);
            $table->string('quantity_unit', 40);
            $table->unsignedInteger('units_per_package')->nullable();
            $table->unsignedBigInteger('default_price_minor')->nullable();
            $table->char('currency', 3)->nullable();
            $table->string('region_code', 12)->nullable();
            $table->date('valid_from')->nullable();
            $table->date('valid_to')->nullable();
            $table->string('version', 40);
            $table->string('status', 20)->default('draft')->index();
            $table->boolean('is_active')->default(true)->index();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->index(['material_id', 'status']);
        });

        Schema::create('calculator_rule_sets', function (Blueprint $table) {
            $table->id();
            $table->foreignId('source_id')->constrained('sources')->restrictOnDelete();
            $table->string('key');
            $table->string('version', 40);
            $table->string('schema_version', 40);
            $table->string('status', 20)->default('draft')->index();
            $table->json('applicability_json');
            $table->json('rules_json');
            $table->string('region_code', 12)->nullable();
            $table->date('effective_at')->nullable();
            $table->boolean('is_active')->default(true)->index();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('published_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('published_at')->nullable();
            $table->timestamps();
            $table->unique(['key', 'version']);
            $table->index(['schema_version', 'status']);
        });

        Schema::create('calculator_source', function (Blueprint $table) {
            $table->foreignId('calculator_id')->constrained()->cascadeOnDelete();
            $table->foreignId('source_id')->constrained()->restrictOnDelete();
            $table->boolean('is_required')->default(true);
            $table->unsignedInteger('sort_order')->default(0);
            $table->primary(['calculator_id', 'source_id']);
        });

        Schema::create('calculator_rule_set', function (Blueprint $table) {
            $table->foreignId('calculator_id')->constrained()->cascadeOnDelete();
            $table->foreignId('calculator_rule_set_id')->constrained()->restrictOnDelete();
            $table->boolean('is_required')->default(true);
            $table->primary(['calculator_id', 'calculator_rule_set_id']);
        });

        Schema::create('calculator_material', function (Blueprint $table) {
            $table->foreignId('calculator_id')->constrained()->cascadeOnDelete();
            $table->foreignId('material_id')->constrained()->restrictOnDelete();
            $table->boolean('is_required')->default(false);
            $table->primary(['calculator_id', 'material_id']);
        });

        Schema::create('internal_links', function (Blueprint $table) {
            $table->id();
            $table->string('source_type');
            $table->unsignedBigInteger('source_id');
            $table->string('target_type');
            $table->unsignedBigInteger('target_id');
            $table->string('relationship', 40);
            $table->string('anchor_text');
            $table->unsignedInteger('sort_order')->default(0);
            $table->boolean('is_active')->default(true)->index();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->index(['source_type', 'source_id']);
            $table->index(['target_type', 'target_id']);
            $table->unique(['source_type', 'source_id', 'target_type', 'target_id', 'relationship'], 'internal_link_unique');
        });

        Schema::create('redirects', function (Blueprint $table) {
            $table->id();
            $table->string('source_path')->unique();
            $table->string('destination_path');
            $table->unsignedSmallInteger('http_status')->default(301);
            $table->boolean('is_active')->default(false)->index();
            $table->string('note')->nullable();
            $table->unsignedBigInteger('hit_count')->default(0);
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('audit_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('action', 40)->index();
            $table->string('entity_type');
            $table->unsignedBigInteger('entity_id')->nullable();
            $table->uuid('request_id')->nullable()->index();
            $table->json('before_summary')->nullable();
            $table->json('after_summary')->nullable();
            $table->timestamp('created_at')->useCurrent()->index();
            $table->index(['entity_type', 'entity_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('audit_logs');
        Schema::dropIfExists('redirects');
        Schema::dropIfExists('internal_links');
        Schema::dropIfExists('calculator_material');
        Schema::dropIfExists('calculator_rule_set');
        Schema::dropIfExists('calculator_source');
        Schema::dropIfExists('calculator_rule_sets');
        Schema::dropIfExists('material_packages');
        Schema::dropIfExists('materials');
        Schema::dropIfExists('guides');
        Schema::dropIfExists('calculators');
        Schema::dropIfExists('sources');
        Schema::dropIfExists('calculator_categories');
    }
};
