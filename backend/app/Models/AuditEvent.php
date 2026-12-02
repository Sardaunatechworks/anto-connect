<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use LogicException;

class AuditEvent extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'actor_user_id',
        'actor_name',
        'action',
        'entity_type',
        'entity_id',
        'scope_type',
        'scope_unit_id',
        'request_id',
        'ip_hash',
        'reason',
        'outcome',
        'metadata_json',
        'prev_event_hash',
        'event_hash',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'metadata_json' => 'array',
            'created_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::updating(function () {
            throw new LogicException('AuditEvent records are append-only and cannot be modified (FR-19).');
        });

        static::deleting(function () {
            throw new LogicException('AuditEvent records are append-only and cannot be deleted (FR-19).');
        });
    }
}
