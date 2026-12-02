<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PortalNotification extends Model
{
    protected $fillable = [
        'user_id',
        'channel',
        'template_code',
        'subject',
        'body_redacted',
        'status',
        'read_at',
    ];
}
