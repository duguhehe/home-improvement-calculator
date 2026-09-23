<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('projects', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->char('anonymous_token_hash', 64)->index();
            $table->string('name', 120);
            $table->string('unit_system', 16);
            $table->char('currency', 3)->nullable();
            $table->string('region_code', 12)->nullable();
            $table->string('status', 20)->default('active');
            $table->unsignedInteger('revision')->default(0);
            $table->timestamp('last_calculated_at')->nullable();
            $table->timestamps();
        });

        Schema::create('project_items', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->foreignUuid('project_id')->constrained()->cascadeOnDelete();
            $table->foreignId('calculator_id')->constrained()->restrictOnDelete();
            $table->string('name', 120);
            $table->unsignedInteger('position');
            $table->uuid('current_snapshot_id')->nullable();
            $table->uuid('add_request_id');
            $table->timestamp('removed_at')->nullable();
            $table->timestamps();
            $table->unique(['project_id', 'add_request_id']);
            $table->index(['project_id', 'position']);
        });

        Schema::create('project_item_snapshots', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->foreignUuid('project_item_id')->constrained()->cascadeOnDelete();
            $table->uuid('confirmation_request_id');
            $table->string('schema_version', 20);
            $table->json('payload_json');
            $table->char('payload_sha256', 64);
            $table->timestamp('calculated_at');
            $table->timestamp('created_at')->useCurrent();
            $table->unique(['project_item_id', 'confirmation_request_id'], 'project_snapshot_request_unique');
        });

        Schema::table('project_items', function (Blueprint $table): void {
            $table->foreign('current_snapshot_id')->references('id')->on('project_item_snapshots')->restrictOnDelete();
        });

        Schema::create('project_shopping_snapshots', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->foreignUuid('project_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('version');
            $table->unsignedInteger('source_revision');
            $table->string('schema_version', 20);
            $table->json('source_snapshot_ids_json');
            $table->json('summary_json');
            $table->char('payload_sha256', 64);
            $table->timestamp('created_at')->useCurrent();
            $table->unique(['project_id', 'version']);
        });

        Schema::create('project_shopping_lines', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->foreignUuid('project_shopping_snapshot_id')->constrained()->cascadeOnDelete();
            $table->text('compatibility_key');
            $table->json('line_json');
            $table->json('source_snapshot_ids_json');
            $table->unsignedInteger('position');
            $table->index(['project_shopping_snapshot_id', 'position'], 'project_shopping_lines_snapshot_position_idx');
        });

        Schema::create('project_shares', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->foreignUuid('project_id')->constrained()->cascadeOnDelete();
            $table->char('token_hash', 64);
            $table->string('permission', 20)->default('view');
            $table->timestamp('expires_at')->nullable();
            $table->timestamp('revoked_at')->nullable();
            $table->timestamp('last_accessed_at')->nullable();
            $table->timestamps();
            $table->index(['project_id', 'revoked_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('project_shares');
        Schema::dropIfExists('project_shopping_lines');
        Schema::dropIfExists('project_shopping_snapshots');
        Schema::table('project_items', fn (Blueprint $table) => $table->dropForeign(['current_snapshot_id']));
        Schema::dropIfExists('project_item_snapshots');
        Schema::dropIfExists('project_items');
        Schema::dropIfExists('projects');
    }
};
