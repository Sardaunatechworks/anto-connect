<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ExportLog extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'user_id',
        'export_type',
        'scope_label',
        'filters_json',
        'purpose',
        'row_count',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'filters_json' => 'array',
            'created_at' => 'datetime',
        ];
    }
}
