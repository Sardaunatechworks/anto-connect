<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('phone', 32)->nullable()->after('email');
            $table->string('status', 24)->default('active')->index()->after('password');
            $table->string('invitation_token_hash', 64)->nullable()->unique();
            $table->timestamp('invitation_expires_at')->nullable();
            $table->foreignId('invited_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->boolean('mfa_enabled')->default(false);
            $table->text('mfa_secret_encrypted')->nullable();
            $table->string('pending_mfa_challenge_hash', 64)->nullable();
            $table->string('pending_mfa_code_hash', 64)->nullable();
            $table->timestamp('pending_mfa_expires_at')->nullable();
            $table->unsignedSmallInteger('failed_login_attempts')->default(0);
            $table->timestamp('locked_until')->nullable();
            $table->timestamp('last_login_at')->nullable();
        });

        Schema::create('master_data_imports', function (Blueprint $table) {
            $table->id();
            $table->string('import_type', 40);
            $table->string('version_tag', 40);
            $table->string('source_filename', 255);
            $table->string('source_sha256', 64);
            $table->json('summary_json');
            $table->foreignId('imported_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('created_at')->useCurrent();
        });

        Schema::create('location_units', function (Blueprint $table) {
            $table->id();
            $table->string('unit_type', 20)->index(); // central | state | lga | ward | pu
            $table->string('code', 32)->unique();
            $table->string('name', 160);
            $table->foreignId('parent_id')->nullable()->constrained('location_units')->restrictOnDelete();
            $table->unsignedBigInteger('state_id')->nullable()->index();
            $table->unsignedBigInteger('lga_id')->nullable()->index();
            $table->unsignedBigInteger('ward_id')->nullable()->index();
            $table->string('verification_status', 32)->default('verified')->index();
            $table->date('effective_from')->nullable();
            $table->date('effective_to')->nullable();
            $table->foreignId('import_id')->nullable()->constrained('master_data_imports')->nullOnDelete();
            $table->timestamps();

            $table->index(['unit_type', 'parent_id']);
        });

        Schema::create('roles', function (Blueprint $table) {
            $table->id();
            $table->string('code', 48)->unique();
            $table->string('name', 100);
            $table->string('default_scope_type', 24);
            $table->boolean('requires_mfa')->default(false);
            $table->string('description', 255)->nullable();
            $table->timestamps();
        });

        Schema::create('permissions', function (Blueprint $table) {
            $table->id();
            $table->string('code', 64)->unique();
            $table->string('description', 255)->nullable();
            $table->timestamps();
        });

        Schema::create('role_permissions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('role_id')->constrained('roles')->cascadeOnDelete();
            $table->foreignId('permission_id')->constrained('permissions')->cascadeOnDelete();
            $table->unique(['role_id', 'permission_id']);
        });

        Schema::create('user_role_grants', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('role_id')->constrained('roles')->restrictOnDelete();
            $table->string('scope_type', 24)->index(); // central | lga | ward | pu | verification
            $table->foreignId('scope_unit_id')->nullable()->constrained('location_units')->restrictOnDelete();
            $table->timestamp('valid_from')->useCurrent();
            $table->timestamp('valid_until')->nullable();
            $table->foreignId('granted_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('reason', 255);
            $table->boolean('is_break_glass')->default(false);
            $table->timestamp('revoked_at')->nullable();
            $table->string('revoked_reason', 255)->nullable();
            $table->timestamps();

            $table->index(['user_id', 'revoked_at']);
        });

        Schema::create('audit_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('actor_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('actor_name', 120);
            $table->string('action', 80)->index();
            $table->string('entity_type', 64)->index();
            $table->string('entity_id', 64)->nullable()->index();
            $table->string('scope_type', 24)->nullable();
            $table->unsignedBigInteger('scope_unit_id')->nullable()->index();
            $table->string('request_id', 64)->nullable();
            $table->string('ip_hash', 64)->nullable();
            $table->string('reason', 255)->nullable();
            $table->string('outcome', 32)->default('success');
            $table->json('metadata_json')->nullable();
            $table->string('prev_event_hash', 64)->nullable();
            $table->string('event_hash', 64)->unique();
            $table->timestamp('created_at')->useCurrent()->index();
        });

        Schema::create('system_settings', function (Blueprint $table) {
            $table->id();
            $table->string('setting_key', 80)->unique();
            $table->json('value_json');
            $table->foreignId('updated_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('change_reason', 255)->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('system_settings');
        Schema::dropIfExists('audit_events');
        Schema::dropIfExists('user_role_grants');
        Schema::dropIfExists('role_permissions');
        Schema::dropIfExists('permissions');
        Schema::dropIfExists('roles');
        Schema::dropIfExists('location_units');
        Schema::dropIfExists('master_data_imports');
    }
};
