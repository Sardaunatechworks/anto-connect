<?php

namespace App\Console\Commands;

use App\Domains\Governance\AuditService;
use App\Models\LocationUnit;
use App\Models\Role;
use App\Models\User;
use App\Models\UserRoleGrant;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class CreateAgcnUserCommand extends Command
{
    protected $signature = 'agcn:create-user
        {--name= : Full name of the user}
        {--email= : Unique login email}
        {--password= : Strong initial password (prompted securely if omitted)}
        {--role=central_coordinator : Role code (e.g. central_coordinator, lga_coordinator, ward_coordinator, pu_coordinator, registrar, system_administrator)}
        {--scope=central : Scope type (central, lga, ward, pu, verification)}
        {--unit= : INEC location code for scoped roles (e.g. 17-06, 17-06-01, 17-06-01-001)}
        {--mfa=0 : Enable MFA (1 or 0)}';

    protected $description = 'Securely provision an authorized AGCN user account with an explicit scoped role grant.';

    public function handle(): int
    {
        $name = trim((string) ($this->option('name') ?: $this->ask('Full Name')));
        $email = strtolower(trim((string) ($this->option('email') ?: $this->ask('Email Address'))));
        $password = (string) ($this->option('password') ?: $this->secret('Initial Password (min 10 chars)'));
        $roleCode = trim((string) $this->option('role'));
        $scopeType = trim((string) $this->option('scope'));
        $unitCode = $this->option('unit') ? trim((string) $this->option('unit')) : null;
        $mfaEnabled = (bool) ((int) $this->option('mfa'));

        if (strlen($password) < 10) {
            $this->error('Password must be at least 10 characters.');
            return self::FAILURE;
        }

        $role = Role::query()->where('code', $roleCode)->first();
        if (! $role) {
            $this->error("Unknown role code '{$roleCode}'.");
            return self::FAILURE;
        }

        $unit = null;
        if (in_array($scopeType, ['lga', 'ward', 'pu'], true)) {
            if (! $unitCode) {
                $this->error("--unit=<INEC_CODE> is required when --scope={$scopeType}.");
                return self::FAILURE;
            }
            $unit = LocationUnit::query()
                ->where('unit_type', $scopeType)
                ->where('code', $unitCode)
                ->first();
            if (! $unit) {
                $this->error("Location unit '{$unitCode}' of type '{$scopeType}' not found. Run AgcnMasterSeeder first.");
                return self::FAILURE;
            }
        }

        DB::transaction(function () use ($name, $email, $password, $role, $scopeType, $unit, $mfaEnabled) {
            $user = User::query()->updateOrCreate(
                ['email' => $email],
                [
                    'name' => $name,
                    'password' => Hash::make($password),
                    'status' => 'active',
                    'mfa_enabled' => $mfaEnabled,
                    'failed_login_attempts' => 0,
                    'locked_until' => null,
                ]
            );

            UserRoleGrant::query()->updateOrCreate(
                [
                    'user_id' => $user->id,
                    'role_id' => $role->id,
                    'scope_type' => $scopeType,
                    'scope_unit_id' => $unit?->id,
                ],
                [
                    'valid_from' => now(),
                    'reason' => 'Production credential provisioned via agcn:create-user',
                    'revoked_at' => null,
                ]
            );

            AuditService::record(
                action: 'user.provisioned_cli',
                entityType: 'user',
                entityId: $user->id,
                reason: "Provisioned {$role->code} ({$scopeType})",
                metadata: [
                    'email' => $email,
                    'role' => $role->code,
                    'scope_type' => $scopeType,
                    'unit_code' => $unit?->code,
                ]
            );
        });

        $this->info("Provisioned {$name} <{$email}> as {$role->name} ({$scopeType}" . ($unit ? ": {$unit->code}" : '') . ').');
        return self::SUCCESS;
    }
}
