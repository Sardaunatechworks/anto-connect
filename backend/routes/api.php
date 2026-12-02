<?php

use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\CardAndVerificationController;
use App\Http\Controllers\Api\V1\CommitteeAndLocationController;
use App\Http\Controllers\Api\V1\DashboardAndReportController;
use App\Http\Controllers\Api\V1\GovernanceController;
use App\Http\Controllers\Api\V1\MemberController;
use App\Http\Controllers\Api\V1\ReviewController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    // Public rate-limited authentication & minimal QR verification endpoints (SRS §9, §13)
    Route::post('/auth/login', [AuthController::class, 'login'])->middleware('throttle:login');
    Route::post('/auth/mfa/verify', [AuthController::class, 'verifyMfa'])->middleware('throttle:login');
    Route::get('/verify/{token}', [CardAndVerificationController::class, 'verifyPublic'])->middleware('throttle:verify');

    // All protected endpoints enforce server-side Sanctum auth + deny-by-default ScopeGuard (FR-01)
    Route::middleware('auth:sanctum')->group(function () {
        Route::get('/auth/me', [AuthController::class, 'me']);
        Route::post('/auth/logout', [AuthController::class, 'logout']);

        Route::get('/settings/registration-policy', [GovernanceController::class, 'registrationPolicy']);
        Route::get('/dashboard/summary', [DashboardAndReportController::class, 'summary']);
        Route::post('/reports/export-members', [DashboardAndReportController::class, 'exportMembers']);

        Route::get('/locations', [CommitteeAndLocationController::class, 'locations']);

        Route::get('/members', [MemberController::class, 'index']);
        Route::post('/members', [MemberController::class, 'store']);
        Route::get('/members/{member}', [MemberController::class, 'show']);
        Route::patch('/members/{member}', [MemberController::class, 'update']);

        Route::get('/reviews', [ReviewController::class, 'index']);
        Route::post('/reviews/{review}/decision', [ReviewController::class, 'decide']);

        Route::get('/committees/slots', [CommitteeAndLocationController::class, 'slots']);
        Route::get('/appointments', [CommitteeAndLocationController::class, 'appointments']);
        Route::post('/appointments', [CommitteeAndLocationController::class, 'proposeAppointment']);
        Route::post('/appointments/{appointment}/decision', [CommitteeAndLocationController::class, 'decideAppointment']);

        Route::get('/cards', [CardAndVerificationController::class, 'index']);
        Route::post('/cards/issue', [CardAndVerificationController::class, 'issue']);
        Route::post('/cards/bulk-issue', [CardAndVerificationController::class, 'bulkIssue']);
        Route::post('/cards/{card}/reissue', [CardAndVerificationController::class, 'reissue']);
        Route::post('/cards/{card}/revoke', [CardAndVerificationController::class, 'revoke']);
        Route::get('/cards/{card}/pdf', [CardAndVerificationController::class, 'downloadPdf']);

        Route::get('/activities', [CommitteeAndLocationController::class, 'activities']);
        Route::post('/activities', [CommitteeAndLocationController::class, 'storeActivity']);

        Route::get('/governance/audit-events', [GovernanceController::class, 'auditEvents']);
        Route::post('/governance/role-grants', [GovernanceController::class, 'grantRole']);
        Route::post('/governance/break-glass', [GovernanceController::class, 'activateBreakGlass']);
        Route::get('/governance/privacy-requests', [GovernanceController::class, 'privacyRequests']);
        Route::post('/governance/privacy-requests', [GovernanceController::class, 'storePrivacyRequest']);
        Route::get('/governance/settings', [GovernanceController::class, 'settings']);
        Route::post('/governance/settings', [GovernanceController::class, 'updateSettings']);
    });
});
