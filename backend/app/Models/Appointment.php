<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Appointment extends Model
{
    protected $fillable = [
        'member_id',
        'slot_id',
        'unit_id',
        'lga_id',
        'ward_id',
        'pu_id',
        'status',
        'conflict_warning',
        'effective_from',
        'effective_to',
        'submitted_by_user_id',
        'approved_by_user_id',
        'decision_reason',
        'decided_at',
        'closed_reason',
    ];

    protected function casts(): array
    {
        return [
            'effective_from' => 'date:Y-m-d',
            'effective_to' => 'date:Y-m-d',
            'decided_at' => 'datetime',
        ];
    }

    public function member(): BelongsTo
    {
        return $this->belongsTo(Member::class, 'member_id');
    }

    public function slot(): BelongsTo
    {
        return $this->belongsTo(CommitteePositionSlot::class, 'slot_id');
    }

    public function unit(): BelongsTo
    {
        return $this->belongsTo(LocationUnit::class, 'unit_id');
    }

    public function submittedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'submitted_by_user_id');
    }

    public function approvedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by_user_id');
    }
}
