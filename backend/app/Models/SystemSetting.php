<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SystemSetting extends Model
{
    protected $fillable = [
        'setting_key',
        'value_json',
        'updated_by_user_id',
        'change_reason',
    ];

    protected function casts(): array
    {
        return [
            'value_json' => 'array',
        ];
    }

    public static function getValue(string $key, mixed $default = null): mixed
    {
        $row = self::query()->where('setting_key', $key)->first();
        if (! $row) {
            return $default;
        }
        return $row->value_json['value'] ?? $default;
    }

    public static function setValue(string $key, mixed $value, ?int $userId = null, ?string $reason = null): self
    {
        return self::query()->updateOrCreate(
            ['setting_key' => $key],
            [
                'value_json' => ['value' => $value],
                'updated_by_user_id' => $userId,
                'change_reason' => $reason,
            ]
        );
    }
}
