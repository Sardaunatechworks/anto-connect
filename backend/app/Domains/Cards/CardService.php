<?php

namespace App\Domains\Cards;

use App\Domains\AccessControl\ScopeGuard;
use App\Domains\Governance\AuditService;
use App\Models\CardEvent;
use App\Models\CardVerificationToken;
use App\Models\Member;
use App\Models\MemberCard;
use App\Models\User;
use App\Support\CryptoVault;
use BaconQrCode\Renderer\Image\SvgImageBackEnd;
use BaconQrCode\Renderer\ImageRenderer;
use BaconQrCode\Renderer\RendererStyle\RendererStyle;
use BaconQrCode\Writer;
use Dompdf\Dompdf;
use Dompdf\Options;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

final class CardService
{
    // Exact ISO/IEC 7810 ID-1 / CR80 physical dimensions in PostScript points (1 mm = 2.83464567 pt)
    private const CR80_WIDTH_PT = 242.646;  // 85.60 mm
    private const CR80_HEIGHT_PT = 153.014; // 53.98 mm

    public function issueIndividual(User $actor, Member $member, bool $allowIdempotentReturn = true): MemberCard
    {
        ScopeGuard::requirePermission($actor, 'cards.issue', 'cards');
        $member->load(['lga', 'ward', 'pollingUnit', 'activeAppointments.slot.position', 'activeCard.verificationToken']);
        ScopeGuard::assertUnitInScope($actor, $member->pollingUnit, 'cards.issue');

        if ($member->status !== 'active') {
            throw ValidationException::withMessages([
                'member_id' => ['Cards can only be generated for approved Active members (FR-12).'],
            ]);
        }

        if ($allowIdempotentReturn && $member->activeCard) {
            return $member->activeCard;
        }

        return DB::transaction(function () use ($actor, $member) {
            return $this->createCardAndToken($actor, $member, 'initial_issue', 'Initial individual card issued');
        });
    }

    public function reissue(User $actor, MemberCard $priorCard, string $reason): MemberCard
    {
        ScopeGuard::requirePermission($actor, 'cards.revoke', 'cards');
        $member = Member::query()->with(['lga', 'ward', 'pollingUnit', 'activeAppointments.slot.position'])->findOrFail($priorCard->member_id);
        ScopeGuard::assertUnitInScope($actor, $member->pollingUnit, 'cards.reissue');

        if ($member->status !== 'active') {
            throw ValidationException::withMessages([
                'member_id' => ['Cannot reissue a card for a member whose status is no longer active.'],
            ]);
        }

        return DB::transaction(function () use ($actor, $priorCard, $member, $reason) {
            $newCard = $this->createCardAndToken($actor, $member, 'reissue', $reason);

            $priorCard->update([
                'status' => 'replaced',
                'revoked_by_user_id' => $actor->id,
                'revoked_at' => now(),
                'revoked_reason' => "Replaced by {$newCard->card_number}: {$reason}",
                'replaced_by_card_id' => $newCard->id,
            ]);

            $priorCard->verificationToken()->update([
                'is_active' => false,
                'revoked_at' => now(),
            ]);

            CardEvent::query()->create([
                'member_card_id' => $priorCard->id,
                'event_type' => 'replaced',
                'actor_user_id' => $actor->id,
                'reason' => $reason,
                'created_at' => now(),
            ]);

            AuditService::record(
                action: 'card.reissued',
                entityType: 'member_card',
                entityId: $newCard->card_number,
                actor: $actor,
                reason: $reason,
                metadata: ['prior_card' => $priorCard->card_number]
            );

            return $newCard;
        });
    }

    public function revoke(User $actor, MemberCard $card, string $reason): MemberCard
    {
        ScopeGuard::requirePermission($actor, 'cards.revoke', 'cards');
        $member = Member::query()->with('pollingUnit')->findOrFail($card->member_id);
        ScopeGuard::assertUnitInScope($actor, $member->pollingUnit, 'cards.revoke');

        return DB::transaction(function () use ($actor, $card, $reason) {
            $card->update([
                'status' => 'revoked',
                'revoked_by_user_id' => $actor->id,
                'revoked_at' => now(),
                'revoked_reason' => $reason,
            ]);

            $card->verificationToken()->update([
                'is_active' => false,
                'revoked_at' => now(),
            ]);

            CardEvent::query()->create([
                'member_card_id' => $card->id,
                'event_type' => 'revoked',
                'actor_user_id' => $actor->id,
                'reason' => $reason,
                'created_at' => now(),
            ]);

            AuditService::record(
                action: 'card.revoked',
                entityType: 'member_card',
                entityId: $card->card_number,
                actor: $actor,
                reason: $reason
            );

            return $card->fresh();
        });
    }

    /**
     * Renders a print-ready dual-sided CR80 PDF (85.60mm x 53.98mm) and persists it in private storage.
     */
    public function renderPdfBytes(MemberCard $card): string
    {
        $card->loadMissing(['member.lga', 'member.ward', 'member.pollingUnit', 'verificationToken']);

        if ($card->pdf_private_path && Storage::disk('local')->exists($card->pdf_private_path)) {
            return (string) Storage::disk('local')->get($card->pdf_private_path);
        }

        $rawToken = CryptoVault::decryptField($card->verificationToken?->encrypted_verify_token) ?? 'invalid';
        $verifyUrl = config('agcn.verification_base_url') . '/' . $rawToken;

        $renderer = new ImageRenderer(new RendererStyle(200, 1), new SvgImageBackEnd());
        $writer = new Writer($renderer);
        $svgQr = $writer->writeString($verifyUrl);
        $qrDataUri = 'data:image/svg+xml;base64,' . base64_encode($svgQr);

        $logoPath = resource_path('brand/anto-logo.jpg');
        $logoHtml = file_exists($logoPath)
            ? '<img src="data:image/jpeg;base64,' . base64_encode((string) file_get_contents($logoPath)) . '" style="width:24pt;height:24pt;border-radius:12pt;background:#ffffff;padding:1pt;vertical-align:middle;margin-right:6pt;" alt="ANTO Logo" />'
            : '';

        $member = $card->member;
        $attribution = e((string) config('agcn.card_attribution', 'Powered by Coding Technology of Coding Group PLC'));
        $fullName = e($member->full_name);
        $publicId = e($member->public_member_id);
        $position = e($card->position_snapshot);
        $lgaName = e($member->lga->name);
        $wardName = e($member->ward->name);
        $puLabel = e($member->pollingUnit->display_label);
        $cardNo = e($card->card_number);
        $issueDate = $card->issued_at->format('Y-m-d');
        $expDate = $card->expires_at ? $card->expires_at->format('Y-m-d') : 'Policy Active';

        $html = <<<HTML
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>
  @page { margin: 0pt; size: 242.646pt 153.014pt; }
  body { margin: 0; padding: 0; font-family: DejaVu Sans, sans-serif; color: #0f172a; font-size: 7pt; }
  .page { width: 242.646pt; height: 153.014pt; position: relative; overflow: hidden; box-sizing: border-box; }
  .page-break { page-break-after: always; }
  .header { background-color: #0f4c81; color: #ffffff; padding: 6pt 8pt; border-bottom: 2.5pt solid #d95d00; }
  .header-title { font-size: 7.2pt; font-weight: bold; text-transform: uppercase; letter-spacing: 0.3pt; }
  .header-sub { font-size: 5.5pt; color: #e0f2fe; }
  .front-body { padding: 7pt 8pt; }
  .photo-box { float: left; width: 46pt; height: 56pt; border: 1pt solid #94a3b8; background: #f8fafc; text-align: center; line-height: 54pt; font-size: 5pt; color: #64748b; margin-right: 8pt; }
  .details { float: left; width: 170pt; }
  .name { font-size: 8.5pt; font-weight: bold; color: #092c4c; margin-bottom: 2pt; }
  .member-id { font-size: 7pt; font-weight: bold; color: #157347; margin-bottom: 2pt; }
  .meta { font-size: 6pt; line-height: 1.35; color: #1e293b; }
  .footer-front { position: absolute; bottom: 0; left: 0; right: 0; background: #f1f5f9; border-top: 0.6pt solid #cbd5e1; padding: 3.5pt 8pt; font-size: 5.5pt; color: #334155; }
  .back-stripe { height: 5pt; background-color: #157347; border-bottom: 2pt solid #d95d00; }
  .back-body { padding: 10pt 10pt 6pt 10pt; }
  .qr-box { float: left; width: 72pt; height: 72pt; border: 0.8pt solid #cbd5e1; padding: 3pt; margin-right: 9pt; }
  .back-info { float: left; width: 136pt; font-size: 6pt; line-height: 1.4; color: #1e293b; padding-top: 4pt; }
  .back-title { font-size: 7pt; font-weight: bold; color: #0f4c81; margin-bottom: 3pt; }
  .footer-back { position: absolute; bottom: 0; left: 0; right: 0; background: #092c4c; color: #ffffff; text-align: center; padding: 4.5pt 6pt; font-size: 5.8pt; font-weight: bold; }
</style>
</head>
<body>
  <div class="page page-break">
    <div class="header">
      <table width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td width="28" valign="middle">{$logoHtml}</td>
          <td valign="middle">
            <div class="header-title">APC &bull; ANTO Grassroots Coordination Network</div>
            <div class="header-sub">Official Membership Identity Card &mdash; Jigawa State</div>
          </td>
        </tr>
      </table>
    </div>
    <div class="front-body">
      <div class="photo-box">APPROVED PHOTO</div>
      <div class="details">
        <div class="name">{$fullName}</div>
        <div class="member-id">Member ID: {$publicId}</div>
        <div class="meta"><strong>Role:</strong> {$position}</div>
        <div class="meta"><strong>LGA / Ward:</strong> {$lgaName} / {$wardName}</div>
        <div class="meta"><strong>PU:</strong> {$puLabel}</div>
      </div>
    </div>
    <div class="footer-front">
      Card: {$cardNo} &nbsp;|&nbsp; Issued: {$issueDate} &nbsp;|&nbsp; Valid: {$expDate}
    </div>
  </div>
  <div class="page">
    <div class="back-stripe"></div>
    <div class="back-body">
      <div class="qr-box">
        <img src="{$qrDataUri}" width="72" height="72" alt="QR Verification Code" />
      </div>
      <div class="back-info">
        <div class="back-title">Online Card Verification</div>
        <div>Scan this QR code to verify live card status online.</div>
        <div style="margin-top:4pt; font-size:5.4pt; color:#475569;">
          Property of ANTO Grassroots Coordination Network (AGCN). No sensitive personal identifiers are encoded in this QR credential.
        </div>
      </div>
    </div>
    <div class="footer-back">{$attribution}</div>
  </div>
</body>
</html>
HTML;

        $options = new Options();
        $options->set('isRemoteEnabled', false);
        $options->set('defaultFont', 'DejaVu Sans');

        $dompdf = new Dompdf($options);
        $dompdf->loadHtml($html, 'UTF-8');
        $dompdf->setPaper([0, 0, self::CR80_WIDTH_PT, self::CR80_HEIGHT_PT]);
        $dompdf->render();

        $pdfBytes = $dompdf->output();
        $privatePath = "private/cards/{$card->card_number}.pdf";
        Storage::disk('local')->put($privatePath, $pdfBytes);
        $card->update(['pdf_private_path' => $privatePath]);

        return $pdfBytes;
    }

    /**
     * Minimal, zero-leakage public QR verification lookup (FR-13, SRS §9).
     */
    public function verifyOpaqueToken(string $rawToken): array
    {
        $clean = trim($rawToken);
        if (strlen($clean) < 16 || strlen($clean) > 64) {
            return $this->invalidVerifyPayload();
        }

        $tokenHash = hash('sha256', $clean);
        /** @var CardVerificationToken|null $tokenRecord */
        $tokenRecord = CardVerificationToken::query()
            ->with(['card.member'])
            ->where('token_hash', $tokenHash)
            ->first();

        if (! $tokenRecord || ! $tokenRecord->is_active || $tokenRecord->revoked_at !== null) {
            return $this->invalidVerifyPayload();
        }

        $card = $tokenRecord->card;
        if (! $card || $card->status !== 'active') {
            return $this->invalidVerifyPayload();
        }

        if ($card->expires_at && $card->expires_at->isPast()) {
            return $this->invalidVerifyPayload();
        }

        $member = $card->member;
        if (! $member || $member->status !== 'active') {
            return $this->invalidVerifyPayload();
        }

        $tokenRecord->update(['last_verified_at' => now()]);

        return [
            'valid' => true,
            'status' => 'active',
            'public_member_id' => $member->public_member_id,
            'display_name' => $member->full_name,
            'organization' => 'ANTO Grassroots Coordination Network (AGCN)',
            'verified_at' => now()->utc()->toIso8601String(),
        ];
    }

    private function invalidVerifyPayload(): array
    {
        return [
            'valid' => false,
            'status' => 'invalid',
            'verified_at' => now()->utc()->toIso8601String(),
        ];
    }

    private function createCardAndToken(User $actor, Member $member, string $eventType, string $reason): MemberCard
    {
        do {
            $cardNumber = CryptoVault::opaqueCode('CARD', 8);
        } while (MemberCard::query()->where('card_number', $cardNumber)->exists());

        $positionTitle = $member->activeAppointments->first()?->slot?->position?->title ?? 'Verified Member';
        $validityMonths = (int) config('agcn.card_validity_months', 24);

        $card = MemberCard::query()->create([
            'member_id' => $member->id,
            'card_number' => $cardNumber,
            'template_version' => 'CR80-V1.0',
            'status' => 'active',
            'position_snapshot' => $positionTitle,
            'issued_by_user_id' => $actor->id,
            'issued_at' => now(),
            'expires_at' => $validityMonths > 0 ? now()->addMonths($validityMonths) : null,
        ]);

        $tokenBundle = CryptoVault::generateQrVerificationToken();
        CardVerificationToken::query()->create([
            'member_card_id' => $card->id,
            'token_hash' => $tokenBundle['token_hash'],
            'encrypted_verify_token' => $tokenBundle['encrypted_token'],
            'is_active' => true,
        ]);

        CardEvent::query()->create([
            'member_card_id' => $card->id,
            'event_type' => $eventType,
            'actor_user_id' => $actor->id,
            'reason' => $reason,
            'created_at' => now(),
        ]);

        AuditService::record(
            action: 'card.issued',
            entityType: 'member_card',
            entityId: $card->card_number,
            actor: $actor,
            reason: $reason,
            metadata: [
                'member_id' => $member->public_member_id,
                'template' => 'CR80-V1.0',
            ]
        );

        return $card->fresh(['member.lga', 'member.ward', 'member.pollingUnit', 'verificationToken']);
    }
}
