<?php

namespace App\Http\Controllers\Api\V1;

use App\Domains\AccessControl\ScopeGuard;
use App\Domains\Governance\AuditService;
use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function login(Request $request): JsonResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        /** @var User|null $user */
        $user = User::query()->where('email', strtolower(trim($credentials['email'])))->first();

        // Generic error message prevents account enumeration (SRS §13)
        if (! $user || $user->status !== 'active') {
            AuditService::record(
                action: 'auth.login_failed',
                entityType: 'user',
                reason: 'Invalid credentials or inactive account',
                outcome: 'denied',
                request: $request
            );
            throw ValidationException::withMessages([
                'email' => ['Invalid login credentials provided.'],
            ]);
        }

        if ($user->locked_until && $user->locked_until->isFuture()) {
            AuditService::record(
                action: 'auth.locked_out',
                entityType: 'user',
                entityId: $user->id,
                actor: $user,
                reason: 'Attempted login while account locked out',
                outcome: 'denied',
                request: $request
            );
            throw ValidationException::withMessages([
                'email' => ['Account temporarily locked due to repeated failed attempts. Please try again later.'],
            ]);
        }

        if (! Hash::check($credentials['password'], $user->password)) {
            $attempts = $user->failed_login_attempts + 1;
            $user->update([
                'failed_login_attempts' => $attempts,
                'locked_until' => $attempts >= 5 ? now()->addMinutes(15) : null,
            ]);

            AuditService::record(
                action: 'auth.login_failed',
                entityType: 'user',
                entityId: $user->id,
                actor: $user,
                reason: 'Password mismatch',
                outcome: 'denied',
                request: $request
            );

            throw ValidationException::withMessages([
                'email' => ['Invalid login credentials provided.'],
            ]);
        }

        // Privileged MFA step-up challenge when enabled on user account (FR-04)
        if ($user->mfa_enabled) {
            $challengeRaw = bin2hex(random_bytes(16));
            $otpCode = str_pad((string) random_int(100000, 999999), 6, '0', STR_PAD_LEFT);
            $user->update([
                'pending_mfa_challenge_hash' => hash('sha256', $challengeRaw),
                'pending_mfa_code_hash' => hash('sha256', $otpCode),
                'pending_mfa_expires_at' => now()->addMinutes(10),
            ]);

            AuditService::record(
                action: 'auth.mfa_challenged',
                entityType: 'user',
                entityId: $user->id,
                actor: $user,
                reason: 'MFA step-up issued',
                request: $request
            );

            return response()->json([
                'mfa_required' => true,
                'challenge_token' => $challengeRaw,
            ]);
        }

        $user->update([
            'failed_login_attempts' => 0,
            'locked_until' => null,
            'last_login_at' => now(),
        ]);

        $token = $user->createToken('agcn-session', ['*'], now()->addHours(12))->plainTextToken;

        AuditService::record(
            action: 'auth.login_succeeded',
            entityType: 'user',
            entityId: $user->id,
            actor: $user,
            request: $request
        );

        return response()->json([
            'token' => $token,
            'data' => $this->serializeUser($user, true),
        ]);
    }

    public function verifyMfa(Request $request): JsonResponse
    {
        $data = $request->validate([
            'challenge_token' => ['required', 'string'],
            'code' => ['required', 'digits:6'],
        ]);

        $challengeHash = hash('sha256', $data['challenge_token']);
        /** @var User|null $user */
        $user = User::query()
            ->where('pending_mfa_challenge_hash', $challengeHash)
            ->first();

        if (
            ! $user ||
            ! $user->pending_mfa_expires_at ||
            $user->pending_mfa_expires_at->isPast() ||
            ! hash_equals((string) $user->pending_mfa_code_hash, hash('sha256', $data['code']))
        ) {
            throw ValidationException::withMessages([
                'code' => ['Invalid or expired MFA verification code.'],
            ]);
        }

        $user->update([
            'pending_mfa_challenge_hash' => null,
            'pending_mfa_code_hash' => null,
            'pending_mfa_expires_at' => null,
            'failed_login_attempts' => 0,
            'last_login_at' => now(),
        ]);

        $token = $user->createToken('agcn-mfa-session', ['*'], now()->addHours(12))->plainTextToken;

        AuditService::record(
            action: 'auth.mfa_verified',
            entityType: 'user',
            entityId: $user->id,
            actor: $user,
            request: $request
        );

        return response()->json([
            'token' => $token,
            'data' => $this->serializeUser($user, true),
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        return response()->json([
            'data' => $this->serializeUser($user, true),
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        /** @var User|null $user */
        $user = $request->user();
        if ($user) {
            $user->currentAccessToken()?->delete();
            AuditService::record(
                action: 'auth.logout',
                entityType: 'user',
                entityId: $user->id,
                actor: $user,
                request: $request
            );
        }

        return response()->json(['message' => 'Signed out successfully.']);
    }

    private function serializeUser(User $user, bool $mfaVerified): array
    {
        $grants = ScopeGuard::activeGrants($user);
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'phone' => $user->phone,
            'status' => $user->status,
            'mfa_enabled' => $user->mfa_enabled,
            'mfa_verified' => $mfaVerified,
            'permissions' => ScopeGuard::permissionsFor($user),
            'grants' => $grants->map(fn ($g) => [
                'id' => $g->id,
                'role_code' => $g->role->code,
                'role_name' => $g->role->name,
                'scope_type' => $g->scope_type,
                'scope_unit_id' => $g->scope_unit_id,
                'scope_unit_code' => $g->scopeUnit?->code,
                'scope_unit_name' => $g->scopeUnit?->name,
                'valid_from' => $g->valid_from->toIso8601String(),
                'valid_until' => $g->valid_until?->toIso8601String(),
                'is_break_glass' => $g->is_break_glass,
            ])->values(),
        ];
    }
}
