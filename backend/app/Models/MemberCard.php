<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class MemberCard extends Model
{
    protected $fillable = [
        'member_id',
        'card_number',
        'template_version',
        'status',
        'position_snapshot',
        'pdf_private_path',
        'issued_by_user_id',
        'issued_at',
        'expires_at',
        'revoked_by_user_id',
        'revoked_at',
        'revoked_reason',
        'replaced_by_card_id',
    ];

    protected $hidden = [
        'pdf_private_path',
    ];

    protected function casts(): array
    {
        return [
            'issued_at' => 'datetime',
            'expires_at' => 'datetime',
            'revoked_at' => 'datetime',
        ];
    }

    public function member(): BelongsTo
    {
        return $this->belongsTo(Member::class, 'member_id');
    }

    public function verificationToken(): HasOne
    {
        return $this->hasOne(CardVerificationToken::class, 'member_card_id');
    }
}
