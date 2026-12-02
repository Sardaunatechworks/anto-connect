<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class UserRoleGrant extends Model
{
    protected $fillable = [
        'user_id',
        'role_id',
        'scope_type',
        'scope_unit_id',
        'valid_from',
        'valid_until',
        'granted_by_user_id',
        'reason',
        'is_break_glass',
        'revoked_at',
        'revoked_reason',
    ];

    protected function casts(): array
    {
        return [
            'valid_from' => 'datetime',
            'valid_until' => 'datetime',
            'revoked_at' => 'datetime',
            'is_break_glass' => 'boolean',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function role(): BelongsTo
    {
        return $this->belongsTo(Role::class, 'role_id');
    }

    public function scopeUnit(): BelongsTo
    {
        return $this->belongsTo(LocationUnit::class, 'scope_unit_id');
    }
}
