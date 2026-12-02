<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MembershipReview extends Model
{
    protected $fillable = [
        'member_id',
        'candidate_member_id',
        'review_type',
        'status',
        'match_signal',
        'masked_identifier',
        'submitted_by_user_id',
        'reviewed_by_user_id',
        'decision_reason',
        'reviewed_at',
    ];

    protected function casts(): array
    {
        return [
            'reviewed_at' => 'datetime',
        ];
    }

    public function member(): BelongsTo
    {
        return $this->belongsTo(Member::class, 'member_id');
    }

    public function candidateMember(): BelongsTo
    {
        return $this->belongsTo(Member::class, 'candidate_member_id');
    }

    public function submittedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'submitted_by_user_id');
    }

    public function reviewedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by_user_id');
    }
}
