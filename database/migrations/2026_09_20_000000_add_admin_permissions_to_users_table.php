<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->boolean('can_access_admin')->default(false)->after('password')->index();
            $table->boolean('can_edit_content')->default(false)->after('can_access_admin');
            $table->boolean('can_publish_content')->default(false)->after('can_edit_content');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropIndex(['can_access_admin']);
            $table->dropColumn(['can_access_admin', 'can_edit_content', 'can_publish_content']);
        });
    }
};
