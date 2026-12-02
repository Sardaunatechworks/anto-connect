<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PrivacyRequest extends Model
{
    protected $fillable = [
        'member_id',
        'public_member_id',
        'request_type',
        'status',
        'reason',
        'resolution_notes',
        'requested_by_user_id',
        'handled_by_user_id',
        'due_at',
        'resolved_at',
    ];

    protected function casts(): array
    {
        return [
            'due_at' => 'date:Y-m-d',
            'resolved_at' => 'datetime',
        ];
    }
}
