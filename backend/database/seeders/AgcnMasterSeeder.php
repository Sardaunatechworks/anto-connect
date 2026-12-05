<?php

namespace Database\Seeders;

use App\Domains\Committees\CommitteeSlotService;
use App\Models\CardTemplate;
use App\Models\LocationUnit;
use App\Models\MasterDataImport;
use App\Models\Permission;
use App\Models\Role;
use App\Models\SystemSetting;
use Illuminate\Database\Seeder;

class AgcnMasterSeeder extends Seeder
{
    public function run(): void
    {
        $this->seedPermissionsAndRoles();
        $this->seedLocationsAndSlots();
        $this->seedDefaultSettingsAndTemplates();
    }

    private function seedPermissionsAndRoles(): void
    {
        $allPermissions = [
            'dashboard.view' => 'View scoped aggregate dashboard',
            'locations.view' => 'Browse controlled location hierarchy',
            'locations.import' => 'Execute versioned location master import',
            'members.view' => 'View scoped member directory and profiles',
            'members.create' => 'Register member drafts and submissions',
            'members.update' => 'Update or correct member records in scope',
            'reviews.view' => 'View pending membership review queue',
            'reviews.decide' => 'Approve, return, or reject membership records',
            'duplicates.review' => 'Access restricted duplicate resolution workbench',
            'appointments.view' => 'View committee positions and appointments',
            'appointments.propose' => 'Propose committee appointments',
            'appointments.decide' => 'Approve or reject committee appointments',
            'cards.view' => 'Preview and view membership ID cards',
            'cards.issue' => 'Generate individual CR80 membership ID card',
            'cards.bulk_issue' => 'Run authorized scoped bulk card generation',
            'cards.revoke' => 'Revoke or reissue membership ID cards',
            'activities.view' => 'View coordination meetings and activities',
            'activities.create' => 'Record coordination meetings and activities',
            'reports.view' => 'View scoped operational reports',
            'exports.execute' => 'Execute purpose-confirmed scoped exports',
            'governance.view' => 'Access governance, audit, or settings console',
            'governance.audit' => 'Search append-only audit events',
            'governance.manage_roles' => 'Grant or revoke user role scopes',
            'governance.break_glass' => 'Initiate audited emergency break-glass access',
            'governance.privacy_requests' => 'Process NDPA data-subject privacy requests',
            'governance.settings' => 'Update system and brand configuration',
        ];

        $permIdsByCode = [];
        foreach ($allPermissions as $code => $desc) {
            $p = Permission::query()->updateOrCreate(['code' => $code], ['description' => $desc]);
            $permIdsByCode[$code] = $p->id;
        }

        // All 12 SRS Section 4 Roles
        $rolesMatrix = [
            'central_coordinator' => [
                'name' => 'Central Coordinator',
                'scope' => 'central',
                'mfa' => true,
                'perms' => array_keys($allPermissions),
            ],
            'central_secretary' => [
                'name' => 'Central Secretary',
                'scope' => 'central',
                'mfa' => true,
                'perms' => [
                    'dashboard.view', 'locations.view', 'members.view', 'reviews.view', 'reviews.decide',
                    'duplicates.review', 'appointments.view', 'appointments.propose', 'appointments.decide',
                    'cards.view', 'cards.issue', 'cards.bulk_issue', 'cards.revoke',
                    'activities.view', 'activities.create', 'reports.view', 'exports.execute',
                    'governance.view', 'governance.audit', 'governance.privacy_requests',
                ],
            ],
            'lga_coordinator' => [
                'name' => 'LGA Coordinator',
                'scope' => 'lga',
                'mfa' => true,
                'perms' => [
                    'dashboard.view', 'locations.view', 'members.view', 'members.update',
                    'reviews.view', 'reviews.decide', 'duplicates.review',
                    'appointments.view', 'appointments.propose', 'appointments.decide',
                    'cards.view', 'cards.issue', 'cards.bulk_issue',
                    'activities.view', 'activities.create', 'reports.view', 'exports.execute',
                ],
            ],
            'lga_assistant' => [
                'name' => 'LGA Assistant',
                'scope' => 'lga',
                'mfa' => false,
                'perms' => [
                    'dashboard.view', 'locations.view', 'members.view', 'reviews.view',
                    'appointments.view', 'appointments.propose', 'cards.view',
                    'activities.view', 'activities.create', 'reports.view',
                ],
            ],
            'lga_secretary' => [
                'name' => 'LGA Secretary',
                'scope' => 'lga',
                'mfa' => false,
                'perms' => [
                    'dashboard.view', 'locations.view', 'members.view', 'appointments.view',
                    'appointments.propose', 'cards.view', 'cards.issue',
                    'activities.view', 'activities.create', 'reports.view',
                ],
            ],
            'ward_coordinator' => [
                'name' => 'Ward Coordinator',
                'scope' => 'ward',
                'mfa' => false,
                'perms' => [
                    'dashboard.view', 'locations.view', 'members.view', 'members.create', 'members.update',
                    'reviews.view', 'reviews.decide', 'appointments.view', 'appointments.propose',
                    'cards.view', 'cards.issue', 'activities.view', 'activities.create', 'reports.view',
                ],
            ],
            'ward_secretary' => [
                'name' => 'Ward Secretary',
                'scope' => 'ward',
                'mfa' => false,
                'perms' => [
                    'dashboard.view', 'locations.view', 'members.view', 'members.create', 'members.update',
                    'appointments.view', 'activities.view', 'activities.create', 'reports.view',
                ],
            ],
            'pu_coordinator' => [
                'name' => 'PU Coordinator',
                'scope' => 'pu',
                'mfa' => false,
                'perms' => [
                    'dashboard.view', 'locations.view', 'members.view', 'members.create', 'members.update',
                    'appointments.view', 'activities.view', 'activities.create',
                ],
            ],
            'other_committee_member' => [
                'name' => 'Other Committee Member',
                'scope' => 'pu',
                'mfa' => false,
                'perms' => ['dashboard.view', 'locations.view'],
            ],
            'registrar' => [
                'name' => 'Registrar',
                'scope' => 'pu',
                'mfa' => false,
                'perms' => ['dashboard.view', 'locations.view', 'members.view', 'members.create', 'members.update'],
            ],
            'verifier' => [
                'name' => 'Verifier',
                'scope' => 'verification',
                'mfa' => false,
                'perms' => [],
            ],
            'system_administrator' => [
                'name' => 'System Administrator',
                'scope' => 'central',
                'mfa' => true,
                'perms' => [
                    'locations.view', 'locations.import', 'governance.view', 'governance.audit',
                    'governance.manage_roles', 'governance.break_glass', 'governance.settings',
                ],
            ],
        ];

        foreach ($rolesMatrix as $code => $cfg) {
            $role = Role::query()->updateOrCreate(
                ['code' => $code],
                [
                    'name' => $cfg['name'],
                    'default_scope_type' => $cfg['scope'],
                    'requires_mfa' => $cfg['mfa'],
                ]
            );
            $syncIds = array_map(fn (string $p) => $permIdsByCode[$p], $cfg['perms']);
            $role->permissions()->sync($syncIds);
        }
    }

    private function seedLocationsAndSlots(): void
    {
        $jsonPath = base_path('../data/master/jigawa_agcn_locations_v1.json');
        if (! file_exists($jsonPath)) {
            return;
        }

        $payload = json_decode((string) file_get_contents($jsonPath), true);
        $import = MasterDataImport::query()->create([
            'import_type' => 'locations_master',
            'version_tag' => $payload['schema_version'] ?? '1.0.0',
            'source_filename' => 'jigawa_agcn_locations_v1.json',
            'source_sha256' => hash_file('sha256', $jsonPath),
            'summary_json' => $payload['summary'] ?? [],
            'created_at' => now(),
        ]);

        $central = LocationUnit::query()->updateOrCreate(
            ['code' => 'AGCN-CENTRAL'],
            [
                'unit_type' => 'central',
                'name' => 'ANTO Grassroots Coordination Network (Central Secretariat)',
                'verification_status' => 'verified',
                'import_id' => $import->id,
            ]
        );

        $stateData = $payload['state'];
        $state = LocationUnit::query()->updateOrCreate(
            ['code' => $stateData['code']],
            [
                'unit_type' => 'state',
                'name' => $stateData['name'],
                'parent_id' => $central->id,
                'verification_status' => 'verified',
                'import_id' => $import->id,
            ]
        );
        $state->update(['state_id' => $state->id]);

        foreach ($stateData['lgas'] as $lgaData) {
            $lga = LocationUnit::query()->updateOrCreate(
                ['code' => $lgaData['code']],
                [
                    'unit_type' => 'lga',
                    'name' => $lgaData['name'],
                    'parent_id' => $state->id,
                    'state_id' => $state->id,
                    'verification_status' => 'verified',
                    'import_id' => $import->id,
                ]
            );
            $lga->update(['lga_id' => $lga->id]);

            foreach ($lgaData['wards'] as $wardData) {
                $ward = LocationUnit::query()->updateOrCreate(
                    ['code' => $wardData['code']],
                    [
                        'unit_type' => 'ward',
                        'name' => $wardData['name'],
                        'parent_id' => $lga->id,
                        'state_id' => $state->id,
                        'lga_id' => $lga->id,
                        'verification_status' => 'verified',
                        'import_id' => $import->id,
                    ]
                );
                $ward->update(['ward_id' => $ward->id]);

                $puRows = [];
                foreach ($wardData['polling_units'] as $puData) {
                    $puRows[] = [
                        'unit_type' => 'pu',
                        'code' => $puData['code'],
                        'name' => $puData['name'],
                        'parent_id' => $ward->id,
                        'state_id' => $state->id,
                        'lga_id' => $lga->id,
                        'ward_id' => $ward->id,
                        'verification_status' => $puData['verification_status'],
                        'import_id' => $import->id,
                        'created_at' => now(),
                        'updated_at' => now(),
                    ];
                }
                LocationUnit::query()->upsert(
                    $puRows,
                    ['code'],
                    ['name', 'parent_id', 'state_id', 'lga_id', 'ward_id', 'verification_status', 'import_id', 'updated_at']
                );
            }
        }

        $wardSlots = (int) SystemSetting::getValue('ward_committee_slots', config('agcn.ward_committee_slots', 5));
        CommitteeSlotService::syncCatalogueAndSlots($wardSlots);
    }

    private function seedDefaultSettingsAndTemplates(): void
    {
        SystemSetting::setValue('ward_committee_slots', (int) config('agcn.ward_committee_slots', 5), null, 'SRS OD-01 baseline');
        SystemSetting::setValue('nin_collection_enabled', (bool) config('agcn.nin_collection_enabled', true), null, 'SRS OD-03 configurable gate');
        SystemSetting::setValue('vin_mode', 'optional', null, 'SRS OD-02 optional pending confirmation');
        SystemSetting::setValue('dob_mode', 'optional', null, 'SRS §6 encrypted optional');
        SystemSetting::setValue('address_mode', 'optional', null, 'SRS §6 locality optional');
        SystemSetting::setValue('photo_mode', 'optional', null, 'SRS §6 private photo optional');

        CardTemplate::query()->updateOrCreate(
            ['version_code' => 'CR80-V1.0'],
            [
                'name' => 'AGCN Official ISO/IEC 7810 ID-1 CR80 Dual-Sided Card',
                'dimensions_mm' => '85.60x53.98',
                'config_json' => [
                    'width_mm' => 85.60,
                    'height_mm' => 53.98,
                    'colors' => ['blue' => '#0f4c81', 'green' => '#157347', 'orange' => '#d95d00'],
                    'attribution' => 'Powered by Coding Technology of Coding Group PLC',
                ],
                'is_active' => true,
            ]
        );
    }
}
