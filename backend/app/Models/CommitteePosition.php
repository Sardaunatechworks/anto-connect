<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CommitteePosition extends Model
{
    protected $fillable = [
        'unit_type',
        'code',
        'title',
        'default_slots',
        'sort_order',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
        ];
    }
}
