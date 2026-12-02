<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CardEvent extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'member_card_id',
        'event_type',
        'actor_user_id',
        'reason',
        'created_at',
    ];
}
