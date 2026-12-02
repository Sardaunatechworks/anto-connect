<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class LocationUnit extends Model
{
    protected $fillable = [
        'unit_type',
        'code',
        'name',
        'parent_id',
        'state_id',
        'lga_id',
        'ward_id',
        'verification_status',
        'effective_from',
        'effective_to',
        'import_id',
    ];

    public function parent(): BelongsTo
    {
        return $this->belongsTo(self::class, 'parent_id');
    }

    public function children(): HasMany
    {
        return $this->hasMany(self::class, 'parent_id');
    }

    public function getDisplayLabelAttribute(): string
    {
        return "{$this->code} — {$this->name}";
    }
}
