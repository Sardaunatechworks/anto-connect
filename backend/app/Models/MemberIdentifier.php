<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class MemberIdentifier extends Model
{
    protected $fillable = [
        'member_id',
        'identifier_type',
        'ciphertext',
        'blind_index',
        'masked_value',
        'key_version',
        'verified_at',
        'retention_until',
    ];

    protected $hidden = [
        'ciphertext',
        'blind_index',
    ];
}
