<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    protected $fillable = [
        'name',
        'email',
        'phone',
        'password',
        'status',
        'invitation_token_hash',
        'invitation_expires_at',
        'invited_by_user_id',
        'mfa_enabled',
        'mfa_secret_encrypted',
        'pending_mfa_challenge_hash',
        'pending_mfa_code_hash',
        'pending_mfa_expires_at',
        'failed_login_attempts',
        'locked_until',
        'last_login_at',
    ];

    protected $hidden = [
        'password',
        'remember_token',
        'invitation_token_hash',
        'mfa_secret_encrypted',
        'pending_mfa_challenge_hash',
        'pending_mfa_code_hash',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'invitation_expires_at' => 'datetime',
            'pending_mfa_expires_at' => 'datetime',
            'locked_until' => 'datetime',
            'last_login_at' => 'datetime',
            'mfa_enabled' => 'boolean',
            'password' => 'hashed',
        ];
    }

    public function roleGrants(): HasMany
    {
        return $this->hasMany(UserRoleGrant::class, 'user_id');
    }
}
