<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CardVerificationToken extends Model
{
    protected $fillable = [
        'member_card_id',
        'token_hash',
        'encrypted_verify_token',
        'is_active',
        'revoked_at',
        'last_verified_at',
    ];

    protected $hidden = [
        'token_hash',
        'encrypted_verify_token',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'revoked_at' => 'datetime',
            'last_verified_at' => 'datetime',
        ];
    }

    public function card(): BelongsTo
    {
        return $this->belongsTo(MemberCard::class, 'member_card_id');
    }
}
