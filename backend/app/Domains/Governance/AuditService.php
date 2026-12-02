<?php

namespace App\Domains\Governance;

use App\Models\AuditEvent;
use App\Models\User;
use Illuminate\Http\Request;

final class AuditService
{
    private const REDACTED_KEYS = [
        'password',
        'password_confirmation',
        'nin',
        'vin',
        'dob',
        'address',
        'raw_token',
        'token',
        'mfa_secret',
        'ciphertext',
    ];

    public static function record(
        string $action,
        string $entityType,
        string|int|null $entityId = null,
        ?User $actor = null,
        ?string $reason = null,
        string $outcome = 'success',
        array $metadata = [],
        ?string $scopeType = null,
        ?int $scopeUnitId = null,
        ?Request $request = null,
    ): AuditEvent {
        $req = $request ?? (app()->bound('request') ? request() : null);
        $actorUser = $actor ?? ($req?->user());
        $actorName = $actorUser ? $actorUser->name . ' <' . $actorUser->email . '>' : 'system/public';

        $sanitizedMeta = self::redactSensitive($metadata);

        $lastEvent = AuditEvent::query()->orderByDesc('id')->first(['event_hash']);
        $prevHash = $lastEvent?->event_hash ?? str_repeat('0', 64);
        $nowIso = now()->utc()->toIso8601String();

        $canonicalPayload = json_encode([
            'prev' => $prevHash,
            'actor_id' => $actorUser?->id,
            'action' => $action,
            'entity_type' => $entityType,
            'entity_id' => $entityId !== null ? (string) $entityId : null,
            'reason' => $reason,
            'outcome' => $outcome,
            'meta' => $sanitizedMeta,
            'ts' => $nowIso,
        ], JSON_UNESCAPED_SLASHES);

        $eventHash = hash('sha256', (string) $canonicalPayload);

        return AuditEvent::query()->create([
            'actor_user_id' => $actorUser?->id,
            'actor_name' => $actorName,
            'action' => $action,
            'entity_type' => $entityType,
            'entity_id' => $entityId !== null ? (string) $entityId : null,
            'scope_type' => $scopeType,
            'scope_unit_id' => $scopeUnitId,
            'request_id' => $req?->header('X-Request-Id') ?? bin2hex(random_bytes(8)),
            'ip_hash' => $req?->ip() ? hash('sha256', $req->ip()) : null,
            'reason' => $reason,
            'outcome' => $outcome,
            'metadata_json' => $sanitizedMeta ?: null,
            'prev_event_hash' => $prevHash,
            'event_hash' => $eventHash,
            'created_at' => now(),
        ]);
    }

    private static function redactSensitive(array $data): array
    {
        $clean = [];
        foreach ($data as $k => $v) {
            if (in_array(strtolower((string) $k), self::REDACTED_KEYS, true)) {
                $clean[$k] = '[REDACTED]';
            } elseif (is_array($v)) {
                $clean[$k] = self::redactSensitive($v);
            } else {
                $clean[$k] = $v;
            }
        }
        return $clean;
    }
}
