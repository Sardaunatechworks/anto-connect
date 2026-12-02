<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class MasterDataImport extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'import_type',
        'version_tag',
        'source_filename',
        'source_sha256',
        'summary_json',
        'imported_by_user_id',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'summary_json' => 'array',
            'created_at' => 'datetime',
        ];
    }
}
