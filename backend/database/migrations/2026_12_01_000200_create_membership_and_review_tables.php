<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('members', function (Blueprint $table) {
            $table->id();
            $table->string('public_member_id', 24)->unique();
            $table->string('full_name', 160)->index();
            $table->string('phone', 32)->nullable();
            $table->string('email', 160)->nullable();
            $table->text('encrypted_dob')->nullable();
            $table->text('encrypted_address')->nullable();
            $table->string('photo_private_path', 255)->nullable();
            $table->string('status', 32)->default('draft')->index();

            $table->foreignId('state_id')->constrained('location_units')->restrictOnDelete();
            $table->foreignId('lga_id')->constrained('location_units')->restrictOnDelete();
            $table->foreignId('ward_id')->constrained('location_units')->restrictOnDelete();
            $table->foreignId('pu_id')->constrained('location_units')->restrictOnDelete();

            $table->timestamp('privacy_notice_accepted_at')->nullable();
            $table->foreignId('created_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('submitted_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('approved_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('approved_at')->nullable();
            $table->unsignedInteger('version')->default(1);
            $table->timestamps();

            $table->index(['lga_id', 'ward_id', 'pu_id', 'status'], 'idx_members_scope_status');
        });

        Schema::create('member_identifiers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('member_id')->constrained('members')->cascadeOnDelete();
            $table->string('identifier_type', 32); // vin | party_membership_id | phone_norm | nin
            $table->text('ciphertext');
            $table->string('blind_index', 64)->index(); // Keyed HMAC-SHA256 digest
            $table->string('masked_value', 40);
            $table->string('key_version', 16)->default('v1');
            $table->timestamp('verified_at')->nullable();
            $table->date('retention_until')->nullable();
            $table->timestamps();

            $table->index(['identifier_type', 'blind_index'], 'idx_identifier_hmac');
        });

        Schema::create('membership_status_histories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('member_id')->constrained('members')->cascadeOnDelete();
            $table->string('from_status', 32)->nullable();
            $table->string('to_status', 32);
            $table->foreignId('actor_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('reason', 255)->nullable();
            $table->timestamp('created_at')->useCurrent();
        });

        Schema::create('membership_reviews', function (Blueprint $table) {
            $table->id();
            $table->foreignId('member_id')->constrained('members')->cascadeOnDelete();
            $table->foreignId('candidate_member_id')->nullable()->constrained('members')->nullOnDelete();
            $table->string('review_type', 40)->index(); // initial_approval | duplicate_match | correction_resubmission
            $table->string('status', 32)->default('pending')->index();
            $table->string('match_signal', 80)->nullable();
            $table->string('masked_identifier', 40)->nullable();
            $table->foreignId('submitted_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('reviewed_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('decision_reason', 255)->nullable();
            $table->timestamp('reviewed_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('membership_reviews');
        Schema::dropIfExists('membership_status_histories');
        Schema::dropIfExists('member_identifiers');
        Schema::dropIfExists('members');
    }
};
