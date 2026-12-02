<?php

namespace App\Domains\AccessControl;

use App\Domains\Governance\AuditService;
use App\Models\LocationUnit;
use App\Models\User;
use App\Models\UserRoleGrant;
use Illuminate\Database\Eloquent\Builder;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;

final class ScopeGuard
{
    /**
     * Returns active, currently valid role grants for the given user.
     *
     * @return \Illuminate\Database\Eloquent\Collection<int, UserRoleGrant>
     */
    public static function activeGrants(User $user)
    {
        $now = now();
        return UserRoleGrant::query()
            ->with(['role.permissions', 'scopeUnit'])
            ->where('user_id', $user->id)
            ->whereNull('revoked_at')
            ->where('valid_from', '<=', $now)
            ->where(function (Builder $q) use ($now) {
                $q->whereNull('valid_until')->orWhere('valid_until', '>', $now);
            })
            ->get();
    }

    /**
     * @return string[]
     */
    public static function permissionsFor(User $user): array
    {
        if ($user->status !== 'active') {
            return [];
        }
        $perms = [];
        foreach (self::activeGrants($user) as $grant) {
            foreach ($grant->role->permissions as $perm) {
                $perms[$perm->code] = true;
            }
        }
        return array_keys($perms);
    }

    public static function hasPermission(User $user, string $permission): bool
    {
        return in_array($permission, self::permissionsFor($user), true);
    }

    public static function requirePermission(User $user, string $permission, string $context = 'api'): void
    {
        if (! self::hasPermission($user, $permission)) {
            AuditService::record(
                action: 'authz.denied',
                entityType: $context,
                actor: $user,
                reason: "Missing required permission: {$permission}",
                outcome: 'denied'
            );
            throw new AccessDeniedHttpException('You do not have permission to perform this action.');
        }
    }

    /**
     * Enforces deny-by-default organizational scope on Eloquent queries (FR-01).
     */
    public static function applyScope(
        Builder $query,
        User $user,
        string $lgaCol = 'lga_id',
        string $wardCol = 'ward_id',
        string $puCol = 'pu_id',
    ): Builder {
        $grants = self::activeGrants($user);
        if ($grants->isEmpty()) {
            return $query->whereRaw('1 = 0');
        }

        // Central Secretariat or active Break-Glass grant covers all AGCN units
        foreach ($grants as $g) {
            if ($g->scope_type === 'central' || $g->is_break_glass) {
                return $query;
            }
        }

        $lgaIds = [];
        $wardIds = [];
        $puIds = [];

        foreach ($grants as $g) {
            if ($g->scope_type === 'lga' && $g->scope_unit_id) {
                $lgaIds[] = $g->scope_unit_id;
            } elseif ($g->scope_type === 'ward' && $g->scope_unit_id) {
                $wardIds[] = $g->scope_unit_id;
            } elseif ($g->scope_type === 'pu' && $g->scope_unit_id) {
                $puIds[] = $g->scope_unit_id;
            }
        }

        if (empty($lgaIds) && empty($wardIds) && empty($puIds)) {
            return $query->whereRaw('1 = 0');
        }

        return $query->where(function (Builder $sub) use ($lgaCol, $wardCol, $puCol, $lgaIds, $wardIds, $puIds) {
            if (! empty($lgaIds)) {
                $sub->orWhereIn($lgaCol, array_unique($lgaIds));
            }
            if (! empty($wardIds)) {
                $sub->orWhereIn($wardCol, array_unique($wardIds));
            }
            if (! empty($puIds)) {
                $sub->orWhereIn($puCol, array_unique($puIds));
            }
        });
    }

    /**
     * Verifies that the target organizational unit falls within the user's assigned scope.
     */
    public static function assertUnitInScope(User $user, LocationUnit $unit, string $actionContext = 'unit.access'): void
    {
        if (self::isUnitInScope($user, $unit)) {
            return;
        }

        AuditService::record(
            action: 'authz.scope_violation',
            entityType: 'location_unit',
            entityId: $unit->id,
            actor: $user,
            reason: "Attempted cross-scope {$actionContext} on unit {$unit->code}",
            outcome: 'denied'
        );

        throw new AccessDeniedHttpException('The requested organizational unit is outside your authorized scope.');
    }

    public static function isUnitInScope(User $user, LocationUnit $unit): bool
    {
        $grants = self::activeGrants($user);
        foreach ($grants as $g) {
            if ($g->scope_type === 'central' || $g->is_break_glass) {
                return true;
            }
            if ($g->scope_type === 'lga' && $g->scope_unit_id) {
                if ($unit->id === $g->scope_unit_id || $unit->lga_id === $g->scope_unit_id) {
                    return true;
                }
            }
            if ($g->scope_type === 'ward' && $g->scope_unit_id) {
                if ($unit->id === $g->scope_unit_id || $unit->ward_id === $g->scope_unit_id) {
                    return true;
                }
            }
            if ($g->scope_type === 'pu' && $g->scope_unit_id) {
                if ($unit->id === $g->scope_unit_id) {
                    return true;
                }
            }
        }
        return false;
    }

    public static function scopeSummaryLabel(User $user): string
    {
        $grants = self::activeGrants($user);
        if ($grants->isEmpty()) {
            return 'No Active Scope';
        }
        $labels = [];
        foreach ($grants as $g) {
            if ($g->is_break_glass) {
                $labels[] = 'Break-Glass All AGCN';
            } elseif ($g->scope_type === 'central') {
                $labels[] = 'Central Secretariat (All AGCN)';
            } elseif ($g->scopeUnit) {
                $labels[] = "{$g->scopeUnit->code} {$g->scopeUnit->name}";
            } else {
                $labels[] = ucfirst($g->scope_type);
            }
        }
        return implode(' | ', array_unique($labels));
    }
}
