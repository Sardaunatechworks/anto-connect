<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('committee_positions', function (Blueprint $table) {
            $table->id();
            $table->string('unit_type', 20)->index(); // central | lga | ward | pu
            $table->string('code', 48)->unique();
            $table->string('title', 120);
            $table->unsignedSmallInteger('default_slots')->default(1);
            $table->unsignedSmallInteger('sort_order')->default(1);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('committee_position_slots', function (Blueprint $table) {
            $table->id();
            $table->foreignId('unit_id')->constrained('location_units')->cascadeOnDelete();
            $table->foreignId('committee_position_id')->constrained('committee_positions')->restrictOnDelete();
            $table->unsignedSmallInteger('max_slots')->default(1);
            $table->date('effective_from')->nullable();
            $table->date('effective_to')->nullable();
            $table->timestamps();

            $table->unique(['unit_id', 'committee_position_id'], 'uniq_unit_position_slot');
        });

        Schema::create('appointments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('member_id')->constrained('members')->restrictOnDelete();
            $table->foreignId('slot_id')->constrained('committee_position_slots')->restrictOnDelete();
            $table->foreignId('unit_id')->constrained('location_units')->restrictOnDelete();
            $table->unsignedBigInteger('lga_id')->nullable()->index();
            $table->unsignedBigInteger('ward_id')->nullable()->index();
            $table->unsignedBigInteger('pu_id')->nullable()->index();
            $table->string('status', 32)->default('pending_review')->index();
            $table->string('conflict_warning', 255)->nullable();
            $table->date('effective_from');
            $table->date('effective_to')->nullable();
            $table->foreignId('submitted_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('approved_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('decision_reason', 255)->nullable();
            $table->timestamp('decided_at')->nullable();
            $table->string('closed_reason', 255)->nullable();
            $table->timestamps();
        });

        Schema::create('appointment_histories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('appointment_id')->constrained('appointments')->cascadeOnDelete();
            $table->string('action', 48);
            $table->string('from_status', 32)->nullable();
            $table->string('to_status', 32);
            $table->foreignId('actor_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('reason', 255)->nullable();
            $table->timestamp('created_at')->useCurrent();
        });

        Schema::create('card_templates', function (Blueprint $table) {
            $table->id();
            $table->string('version_code', 32)->unique();
            $table->string('name', 120);
            $table->string('dimensions_mm', 32)->default('85.60x53.98');
            $table->json('config_json');
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('member_cards', function (Blueprint $table) {
            $table->id();
            $table->foreignId('member_id')->constrained('members')->restrictOnDelete();
            $table->string('card_number', 32)->unique();
            $table->string('template_version', 32)->default('CR80-V1.0');
            $table->string('status', 24)->default('active')->index(); // pending | active | expired | revoked | replaced
            $table->string('position_snapshot', 120)->default('Member');
            $table->string('pdf_private_path', 255)->nullable();
            $table->foreignId('issued_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('issued_at')->useCurrent();
            $table->timestamp('expires_at')->nullable();
            $table->foreignId('revoked_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('revoked_at')->nullable();
            $table->string('revoked_reason', 255)->nullable();
            $table->unsignedBigInteger('replaced_by_card_id')->nullable();
            $table->timestamps();
        });

        Schema::create('card_verification_tokens', function (Blueprint $table) {
            $table->id();
            $table->foreignId('member_card_id')->unique()->constrained('member_cards')->cascadeOnDelete();
            $table->string('token_hash', 64)->unique();
            $table->text('encrypted_verify_token');
            $table->boolean('is_active')->default(true)->index();
            $table->timestamp('revoked_at')->nullable();
            $table->timestamp('last_verified_at')->nullable();
            $table->timestamps();
        });

        Schema::create('card_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('member_card_id')->constrained('member_cards')->cascadeOnDelete();
            $table->string('event_type', 32);
            $table->foreignId('actor_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('reason', 255)->nullable();
            $table->timestamp('created_at')->useCurrent();
        });

        Schema::create('activities', function (Blueprint $table) {
            $table->id();
            $table->foreignId('unit_id')->nullable()->constrained('location_units')->nullOnDelete();
            $table->unsignedBigInteger('lga_id')->nullable()->index();
            $table->unsignedBigInteger('ward_id')->nullable()->index();
            $table->unsignedBigInteger('pu_id')->nullable()->index();
            $table->string('title', 180);
            $table->date('activity_date')->index();
            $table->unsignedInteger('aggregate_attendance')->nullable();
            $table->text('summary')->nullable();
            $table->foreignId('created_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('export_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->restrictOnDelete();
            $table->string('export_type', 48);
            $table->string('scope_label', 160);
            $table->json('filters_json')->nullable();
            $table->string('purpose', 255);
            $table->unsignedInteger('row_count')->default(0);
            $table->timestamp('created_at')->useCurrent();
        });

        Schema::create('privacy_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('member_id')->nullable()->constrained('members')->nullOnDelete();
            $table->string('public_member_id', 24)->index();
            $table->string('request_type', 32); // locate | correct | export | restrict | erase
            $table->string('status', 32)->default('open')->index();
            $table->string('reason', 255);
            $table->text('resolution_notes')->nullable();
            $table->foreignId('requested_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('handled_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->date('due_at')->nullable();
            $table->timestamp('resolved_at')->nullable();
            $table->timestamps();
        });

        Schema::create('portal_notifications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('channel', 24)->default('in_portal');
            $table->string('template_code', 48);
            $table->string('subject', 160);
            $table->text('body_redacted');
            $table->string('status', 24)->default('sent');
            $table->timestamp('read_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('portal_notifications');
        Schema::dropIfExists('privacy_requests');
        Schema::dropIfExists('export_logs');
        Schema::dropIfExists('activities');
        Schema::dropIfExists('card_events');
        Schema::dropIfExists('card_verification_tokens');
        Schema::dropIfExists('member_cards');
        Schema::dropIfExists('card_templates');
        Schema::dropIfExists('appointment_histories');
        Schema::dropIfExists('appointments');
        Schema::dropIfExists('committee_position_slots');
        Schema::dropIfExists('committee_positions');
    }
};
