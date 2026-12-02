<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AppointmentHistory extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'appointment_id',
        'action',
        'from_status',
        'to_status',
        'actor_user_id',
        'reason',
        'created_at',
    ];
}
