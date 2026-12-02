<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Activity extends Model
{
    protected $fillable = [
        'unit_id',
        'lga_id',
        'ward_id',
        'pu_id',
        'title',
        'activity_date',
        'aggregate_attendance',
        'summary',
        'created_by_user_id',
    ];

    protected function casts(): array
    {
        return [
            'activity_date' => 'date:Y-m-d',
        ];
    }

    public function unit(): BelongsTo
    {
        return $this->belongsTo(LocationUnit::class, 'unit_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by_user_id');
    }
}
