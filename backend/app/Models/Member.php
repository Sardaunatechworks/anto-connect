<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Member extends Model
{
    protected $fillable = [
        'public_member_id',
        'full_name',
        'phone',
        'email',
        'encrypted_dob',
        'encrypted_address',
        'photo_private_path',
        'status',
        'state_id',
        'lga_id',
        'ward_id',
        'pu_id',
        'privacy_notice_accepted_at',
        'created_by_user_id',
        'submitted_by_user_id',
        'approved_by_user_id',
        'approved_at',
        'version',
    ];

    protected $hidden = [
        'encrypted_dob',
        'encrypted_address',
        'photo_private_path',
    ];

    protected function casts(): array
    {
        return [
            'privacy_notice_accepted_at' => 'datetime',
            'approved_at' => 'datetime',
            'version' => 'integer',
        ];
    }

    public function lga(): BelongsTo
    {
        return $this->belongsTo(LocationUnit::class, 'lga_id');
    }

    public function ward(): BelongsTo
    {
        return $this->belongsTo(LocationUnit::class, 'ward_id');
    }

    public function pollingUnit(): BelongsTo
    {
        return $this->belongsTo(LocationUnit::class, 'pu_id');
    }

    public function identifiers(): HasMany
    {
        return $this->hasMany(MemberIdentifier::class, 'member_id');
    }

    public function statusHistories(): HasMany
    {
        return $this->hasMany(MembershipStatusHistory::class, 'member_id')->orderByDesc('id');
    }

    public function appointments(): HasMany
    {
        return $this->hasMany(Appointment::class, 'member_id');
    }

    public function activeAppointments(): HasMany
    {
        return $this->hasMany(Appointment::class, 'member_id')->where('status', 'active');
    }

    public function activeCard(): HasOne
    {
        return $this->hasOne(MemberCard::class, 'member_id')->where('status', 'active')->latestOfMany();
    }
}
