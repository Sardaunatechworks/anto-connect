<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class CommitteePositionSlot extends Model
{
    protected $fillable = [
        'unit_id',
        'committee_position_id',
        'max_slots',
        'effective_from',
        'effective_to',
    ];

    public function unit(): BelongsTo
    {
        return $this->belongsTo(LocationUnit::class, 'unit_id');
    }

    public function position(): BelongsTo
    {
        return $this->belongsTo(CommitteePosition::class, 'committee_position_id');
    }

    public function activeAppointments(): HasMany
    {
        return $this->hasMany(Appointment::class, 'slot_id')->where('status', 'active');
    }
}
