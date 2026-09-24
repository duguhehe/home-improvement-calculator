<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('calculator_categories', function (Blueprint $table) {
            $table->string('seed_version', 40)->nullable();
            $table->string('seed_payload_hash', 64)->nullable();
            $table->timestamp('editorially_reviewed_at')->nullable();
            $table->text('editorial_review_note')->nullable();
        });

        Schema::table('guides', function (Blueprint $table) {
            $table->string('seed_version', 40)->nullable();
            $table->string('seed_payload_hash', 64)->nullable();
            $table->timestamp('editorially_reviewed_at')->nullable();
            $table->text('editorial_review_note')->nullable();
        });

        Schema::table('calculators', function (Blueprint $table) {
            $table->timestamp('editorially_reviewed_at')->nullable();
            $table->text('editorial_review_note')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('calculators', function (Blueprint $table) {
            $table->dropColumn(['editorially_reviewed_at', 'editorial_review_note']);
        });
        Schema::table('guides', function (Blueprint $table) {
            $table->dropColumn(['seed_version', 'seed_payload_hash', 'editorially_reviewed_at', 'editorial_review_note']);
        });
        Schema::table('calculator_categories', function (Blueprint $table) {
            $table->dropColumn(['seed_version', 'seed_payload_hash', 'editorially_reviewed_at', 'editorial_review_note']);
        });
    }
};
