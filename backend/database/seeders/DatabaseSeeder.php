<?php

namespace Database\Seeders;

use App\Models\LocationUnit;
use App\Models\Role;
use App\Models\User;
use App\Models\UserRoleGrant;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call(AgcnMasterSeeder::class);

        // Seed synthetic pilot accounts in non-production environments only (SRS §10 & §15)
        if (! app()->environment('production')) {
            $centralUser = User::query()->updateOrCreate(
                ['email' => 'coordinator@agcn-pilot.test'],
                [
                    'name' => 'Suleiman Musa (Synthetic Central Coordinator)',
                    'password' => Hash::make('AgcnPilot#2026!'),
                    'status' => 'active',
                    'mfa_enabled' => false,
                ]
            );

            $centralRole = Role::query()->where('code', 'central_coordinator')->first();
            if ($centralRole) {
                UserRoleGrant::query()->firstOrCreate(
                    ['user_id' => $centralUser->id, 'role_id' => $centralRole->id, 'scope_type' => 'central'],
                    ['reason' => 'Synthetic pilot bootstrap grant', 'valid_from' => now()->subMinute()]
                );
            }

            $abayaPu = LocationUnit::query()->where('code', '17-06-01-001')->first();
            $registrarRole = Role::query()->where('code', 'registrar')->first();
            if ($abayaPu && $registrarRole) {
                $puUser = User::query()->updateOrCreate(
                    ['email' => 'registrar.abaya001@agcn-pilot.test'],
                    [
                        'name' => 'Amina Bello (Synthetic PU 001 Registrar)',
                        'password' => Hash::make('AgcnPilot#2026!'),
                        'status' => 'active',
                    ]
                );
                UserRoleGrant::query()->firstOrCreate(
                    ['user_id' => $puUser->id, 'role_id' => $registrarRole->id, 'scope_unit_id' => $abayaPu->id],
                    [
                        'scope_type' => 'pu',
                        'granted_by_user_id' => $centralUser->id,
                        'reason' => 'Synthetic PU 17-06-01-001 field registrar grant',
                        'valid_from' => now()->subMinute(),
                    ]
                );
            }
        }
    }
}
