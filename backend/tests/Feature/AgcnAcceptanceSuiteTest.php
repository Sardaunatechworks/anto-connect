<?php

namespace Tests\Feature;

use App\Models\AuditEvent;
use App\Models\CardVerificationToken;
use App\Models\CommitteePositionSlot;
use App\Models\LocationUnit;
use App\Models\Member;
use App\Models\MembershipReview;
use App\Models\Role;
use App\Models\User;
use App\Models\UserRoleGrant;
use App\Support\CryptoVault;
use Database\Seeders\AgcnMasterSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use LogicException;
use Tests\TestCase;

class AgcnAcceptanceSuiteTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        $this->seed(AgcnMasterSeeder::class);
    }

    private function createUserWithRole(string $roleCode, string $scopeType, ?LocationUnit $unit = null): User
    {
        $user = User::factory()->create(['status' => 'active', 'mfa_enabled' => false]);
        $role = Role::query()->where('code', $roleCode)->firstOrFail();

        UserRoleGrant::query()->create([
            'user_id' => $user->id,
            'role_id' => $role->id,
            'scope_type' => $scopeType,
            'scope_unit_id' => $unit?->id,
            'valid_from' => now()->subMinute(),
            'reason' => 'Automated test grant',
        ]);

        return $user;
    }

    public function test_organizational_hierarchy_and_five_vs_six_ward_capacity_math(): void
    {
        $this->assertSame(2, LocationUnit::query()->where('unit_type', 'lga')->count());
        $this->assertSame(22, LocationUnit::query()->where('unit_type', 'ward')->count());
        $this->assertSame(455, LocationUnit::query()->where('unit_type', 'pu')->count());
        $this->assertSame(3, LocationUnit::query()->where('verification_status', 'unverified_placeholder')->count());

        // 5-position ward baseline = 6,943 total positions
        $this->assertSame(6943, (int) CommitteePositionSlot::query()->sum('max_slots'));

        $centralCoord = $this->createUserWithRole('central_coordinator', 'central');
        Sanctum::actingAs($centralCoord);

        // Switch OD-01 to 6-position ward configuration -> 6,965 total positions
        $res = $this->postJson('/api/v1/governance/settings', ['ward_committee_slots' => 6]);
        $res->assertOk()->assertJsonPath('data.total_configured_slots', 6965);
    }

    public function test_pu_registrar_and_ward_scope_isolation_blocks_id_tampering(): void
    {
        $pu1 = LocationUnit::query()->where('code', '17-06-01-001')->firstOrFail();
        $pu2 = LocationUnit::query()->where('code', '17-06-01-002')->firstOrFail();
        $chamoPu = LocationUnit::query()->where('code', '17-06-02-001')->firstOrFail();
        $abayaWard = LocationUnit::query()->where('code', '17-06-01')->firstOrFail();

        $pu1Registrar = $this->createUserWithRole('registrar', 'pu', $pu1);
        $pu2Registrar = $this->createUserWithRole('registrar', 'pu', $pu2);
        $chamoRegistrar = $this->createUserWithRole('registrar', 'pu', $chamoPu);
        $abayaWardCoord = $this->createUserWithRole('ward_coordinator', 'ward', $abayaWard);

        // PU2 registrar creates a member in PU2
        Sanctum::actingAs($pu2Registrar);
        $created = $this->postJson('/api/v1/members', [
            'lga_id' => $pu2->lga_id,
            'ward_id' => $pu2->ward_id,
            'pu_id' => $pu2->id,
            'full_name' => 'Ibrahim Sani',
            'privacy_notice_accepted' => true,
        ])->assertCreated();
        $pu2MemberId = $created->json('data.id');

        // Chamo registrar creates a member in Chamo Ward
        Sanctum::actingAs($chamoRegistrar);
        $chamoCreated = $this->postJson('/api/v1/members', [
            'lga_id' => $chamoPu->lga_id,
            'ward_id' => $chamoPu->ward_id,
            'pu_id' => $chamoPu->id,
            'full_name' => 'Hauwa Kabir',
            'privacy_notice_accepted' => true,
        ])->assertCreated();
        $chamoMemberId = $chamoCreated->json('data.id');

        // PU1 registrar cannot view PU2 member by tampering with URL ID
        Sanctum::actingAs($pu1Registrar);
        $this->getJson("/api/v1/members/{$pu2MemberId}")->assertForbidden();

        // PU1 registrar cannot register member into PU2
        $this->postJson('/api/v1/members', [
            'lga_id' => $pu2->lga_id,
            'ward_id' => $pu2->ward_id,
            'pu_id' => $pu2->id,
            'full_name' => 'Cross Scope Attempt',
            'privacy_notice_accepted' => true,
        ])->assertForbidden();

        // Abaya Ward Coordinator can view PU2 (inside Abaya Ward) but NOT Chamo Ward member
        Sanctum::actingAs($abayaWardCoord);
        $this->getJson("/api/v1/members/{$pu2MemberId}")->assertOk();
        $this->getJson("/api/v1/members/{$chamoMemberId}")->assertForbidden();
    }

    public function test_unverified_placeholder_pu_and_invalid_parent_child_rejected(): void
    {
        $central = $this->createUserWithRole('central_coordinator', 'central');
        Sanctum::actingAs($central);

        $placeholderPu = LocationUnit::query()->where('code', '17-06-04-020')->firstOrFail();
        $this->postJson('/api/v1/members', [
            'lga_id' => $placeholderPu->lga_id,
            'ward_id' => $placeholderPu->ward_id,
            'pu_id' => $placeholderPu->id,
            'full_name' => 'Placeholder Test',
            'privacy_notice_accepted' => true,
        ])->assertStatus(422);

        // Mismatched LGA & PU
        $kiyawaLga = LocationUnit::query()->where('code', '17-19')->firstOrFail();
        $dutsePu = LocationUnit::query()->where('code', '17-06-01-001')->firstOrFail();
        $this->postJson('/api/v1/members', [
            'lga_id' => $kiyawaLga->id,
            'ward_id' => $dutsePu->ward_id,
            'pu_id' => $dutsePu->id,
            'full_name' => 'Invalid Hierarchy',
            'privacy_notice_accepted' => true,
        ])->assertStatus(422);
    }

    public function test_nin_gate_disabled_and_duplicate_hmac_signal_opens_restricted_human_review(): void
    {
        $pu = LocationUnit::query()->where('code', '17-06-01-001')->firstOrFail();
        $dutseLga = LocationUnit::query()->where('code', '17-06')->firstOrFail();

        $registrar = $this->createUserWithRole('registrar', 'pu', $pu);
        $lgaReviewer = $this->createUserWithRole('lga_coordinator', 'lga', $dutseLga);

        Sanctum::actingAs($registrar);

        // When NIN collection is enabled, NIN is accepted, encrypted, and never leaked in API response
        $ninRes = $this->postJson('/api/v1/members', [
            'lga_id' => $pu->lga_id,
            'ward_id' => $pu->ward_id,
            'pu_id' => $pu->id,
            'full_name' => 'NIN Enabled Test',
            'nin' => '12345678901',
            'privacy_notice_accepted' => true,
        ])->assertCreated();
        $this->assertArrayNotHasKey('nin', $ninRes->json('data'));

        // When NIN collection is toggled off in SystemSetting, NIN is rejected
        \App\Models\SystemSetting::setValue('nin_collection_enabled', false, null, 'Test disable');
        $this->postJson('/api/v1/members', [
            'lga_id' => $pu->lga_id,
            'ward_id' => $pu->ward_id,
            'pu_id' => $pu->id,
            'full_name' => 'NIN Blocked Test',
            'nin' => '12345678902',
            'privacy_notice_accepted' => true,
        ])->assertStatus(422);
        \App\Models\SystemSetting::setValue('nin_collection_enabled', true, null, 'Test restore');

        // First registration with VIN
        $this->postJson('/api/v1/members', [
            'lga_id' => $pu->lga_id,
            'ward_id' => $pu->ward_id,
            'pu_id' => $pu->id,
            'full_name' => 'Musa Abdullahi',
            'vin' => '90F5B12345678901234',
            'privacy_notice_accepted' => true,
        ])->assertCreated()->assertJsonPath('duplicate_flagged', false);

        // Second registration with same VIN triggers keyed HMAC duplicate review — never auto-merged/rejected
        $dupRes = $this->postJson('/api/v1/members', [
            'lga_id' => $pu->lga_id,
            'ward_id' => $pu->ward_id,
            'pu_id' => $pu->id,
            'full_name' => 'Musa A. Abdullahi',
            'vin' => '90F5-B12345678901234',
            'privacy_notice_accepted' => true,
        ])->assertCreated()->assertJsonPath('duplicate_flagged', true);

        $this->assertSame(3, Member::query()->count());
        $this->assertSame('submitted', $dupRes->json('data.status'));

        // Authorized LGA Coordinator sees masked identifier in restricted duplicate review queue
        Sanctum::actingAs($lgaReviewer);
        $queue = $this->getJson('/api/v1/reviews?status=pending')->assertOk();
        $dupItem = collect($queue->json('data'))->firstWhere('review_type', 'duplicate_match');
        $this->assertNotNull($dupItem);
        $this->assertStringEndsWith('1234', $dupItem['masked_identifier']);
        $this->assertStringNotContainsString('90F5', $dupItem['masked_identifier']);
    }

    public function test_separation_of_duties_blocks_self_approval_and_self_role_elevation(): void
    {
        $abayaWard = LocationUnit::query()->where('code', '17-06-01')->firstOrFail();
        $pu = LocationUnit::query()->where('code', '17-06-01-001')->firstOrFail();

        $wardCoord = $this->createUserWithRole('ward_coordinator', 'ward', $abayaWard);
        Sanctum::actingAs($wardCoord);

        // Ward coordinator submits a member
        $this->postJson('/api/v1/members', [
            'lga_id' => $pu->lga_id,
            'ward_id' => $pu->ward_id,
            'pu_id' => $pu->id,
            'full_name' => 'Self Approval Test',
            'privacy_notice_accepted' => true,
        ])->assertCreated();

        $review = MembershipReview::query()->latest('id')->firstOrFail();

        // Ward coordinator cannot approve own submission
        $this->postJson("/api/v1/reviews/{$review->id}/decision", [
            'decision' => 'approved',
            'reason' => 'Trying to self-approve',
        ])->assertForbidden();

        // Central coordinator cannot self-grant/self-elevate own role
        $central = $this->createUserWithRole('central_coordinator', 'central');
        Sanctum::actingAs($central);
        $this->postJson('/api/v1/governance/role-grants', [
            'user_id' => $central->id,
            'role_code' => 'system_administrator',
            'scope_type' => 'central',
            'reason' => 'Self elevation attempt',
        ])->assertForbidden();
    }

    public function test_appointments_exports_and_cr80_card_qr_lifecycle(): void
    {
        $pu = LocationUnit::query()->where('code', '17-06-01-001')->firstOrFail();
        $abayaWard = LocationUnit::query()->where('code', '17-06-01')->firstOrFail();
        $dutseLga = LocationUnit::query()->where('code', '17-06')->firstOrFail();

        $registrar = $this->createUserWithRole('registrar', 'pu', $pu);
        $wardCoord = $this->createUserWithRole('ward_coordinator', 'ward', $abayaWard);
        $lgaCoord = $this->createUserWithRole('lga_coordinator', 'lga', $dutseLga);
        $central = $this->createUserWithRole('central_coordinator', 'central');

        // 1. Register member as PU registrar
        Sanctum::actingAs($registrar);
        $regRes = $this->postJson('/api/v1/members', [
            'lga_id' => $pu->lga_id,
            'ward_id' => $pu->ward_id,
            'pu_id' => $pu->id,
            'full_name' => 'Zainab Usman',
            'vin' => 'VIN9988776655',
            'dob' => '1990-05-14',
            'address' => 'Abaya Quarters',
            'privacy_notice_accepted' => true,
        ])->assertCreated();
        $memberId = $regRes->json('data.id');
        $review = MembershipReview::query()->where('member_id', $memberId)->firstOrFail();

        // 2. Approve member as LGA Coordinator
        Sanctum::actingAs($lgaCoord);
        $this->postJson("/api/v1/reviews/{$review->id}/decision", [
            'decision' => 'approved',
            'reason' => 'Verified grassroots registration details',
        ])->assertOk();

        // 3. Propose appointment as Ward Coordinator -> Approve as LGA Coordinator (Submitter != Approver)
        Sanctum::actingAs($wardCoord);
        $puSlot = CommitteePositionSlot::query()->where('unit_id', $pu->id)->firstOrFail();
        $apptRes = $this->postJson('/api/v1/appointments', [
            'slot_id' => $puSlot->id,
            'member_id' => $memberId,
            'effective_from' => '2026-12-02',
        ])->assertCreated();
        $apptId = $apptRes->json('data.id');

        // Ward user cannot execute CSV exports (FR-16)
        $this->postJson('/api/v1/reports/export-members', [
            'purpose' => 'Ward level unauthorized export attempt',
        ])->assertForbidden();

        // LGA Coordinator approves appointment & runs authorized export (excluding VIN/DOB/Address)
        Sanctum::actingAs($lgaCoord);
        $this->postJson("/api/v1/appointments/{$apptId}/decision", [
            'decision' => 'active',
            'reason' => 'Approved PU Coordinator appointment',
        ])->assertOk();

        $csvRes = $this->post('/api/v1/reports/export-members', [
            'purpose' => 'Official Dutse LGA monthly roster verification',
        ]);
        $csvRes->assertOk();
        $csvText = $csvRes->streamedContent();
        $this->assertStringContainsString('Zainab Usman', $csvText);
        $this->assertStringNotContainsString('VIN9988776655', $csvText);
        $this->assertStringNotContainsString('1990-05-14', $csvText);
        $this->assertStringNotContainsString('Abaya Quarters', $csvText);

        // 4. Issue CR80 ID Card, download PDF, verify minimal QR response, Reissue & Revoke (FR-12, FR-13)
        Sanctum::actingAs($central);
        $cardRes = $this->postJson('/api/v1/cards/issue', ['member_id' => $memberId])->assertCreated();
        $cardId = $cardRes->json('data.id');

        $pdfRes = $this->get("/api/v1/cards/{$cardId}/pdf")->assertOk();
        $this->assertStringStartsWith('%PDF-', $pdfRes->getContent());

        $tokenRecord = CardVerificationToken::query()->where('member_card_id', $cardId)->firstOrFail();
        $rawToken1 = CryptoVault::decryptField($tokenRecord->encrypted_verify_token);

        // Public verification returns minimal status & member ID — zero VIN/DOB/Address
        $verifyOk = $this->getJson("/api/v1/verify/{$rawToken1}")->assertOk();
        $verifyOk->assertJsonPath('data.valid', true)
            ->assertJsonPath('data.display_name', 'Zainab Usman')
            ->assertJsonMissingPath('data.vin')
            ->assertJsonMissingPath('data.dob')
            ->assertJsonMissingPath('data.address');

        // Reissue invalidates prior token and preserves history
        $reissueRes = $this->postJson("/api/v1/cards/{$cardId}/reissue", [
            'reason' => 'Damaged physical card replaced',
        ])->assertOk();
        $newCardId = $reissueRes->json('data.id');
        $this->assertNotSame($cardId, $newCardId);

        // Old token now fails verification without disclosing identity
        $verifyOld = $this->getJson("/api/v1/verify/{$rawToken1}")->assertOk();
        $verifyOld->assertJsonPath('data.valid', false)
            ->assertJsonMissingPath('data.display_name')
            ->assertJsonMissingPath('data.public_member_id');

        // Revoking the new card also invalidates its token immediately
        $tokenRecord2 = CardVerificationToken::query()->where('member_card_id', $newCardId)->firstOrFail();
        $rawToken2 = CryptoVault::decryptField($tokenRecord2->encrypted_verify_token);
        $this->getJson("/api/v1/verify/{$rawToken2}")->assertJsonPath('data.valid', true);

        $this->postJson("/api/v1/cards/{$newCardId}/revoke", [
            'reason' => 'Security revocation test',
        ])->assertOk();

        $this->getJson("/api/v1/verify/{$rawToken2}")
            ->assertJsonPath('data.valid', false)
            ->assertJsonMissingPath('data.display_name');
    }

    public function test_append_only_audit_events_are_immutable(): void
    {
        $central = $this->createUserWithRole('central_coordinator', 'central');
        Sanctum::actingAs($central);
        $this->getJson('/api/v1/dashboard/summary')->assertOk();

        // Trigger an audited action
        $this->postJson('/api/v1/governance/privacy-requests', [
            'public_member_id' => 'AGCN-TEST0001',
            'request_type' => 'locate',
            'reason' => 'Subject access verification',
        ])->assertCreated();

        $event = AuditEvent::query()->latest('id')->firstOrFail();

        $this->expectException(LogicException::class);
        $event->update(['reason' => 'Tampered reason']);
    }
}
