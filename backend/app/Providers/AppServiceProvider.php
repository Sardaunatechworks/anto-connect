<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        RateLimiter::for('login', function (Request $request) {
            if (app()->environment('local', 'testing')) {
                return Limit::perMinute(100)->by($request->ip());
            }

            $email = strtolower(trim((string) $request->input('email', '')));
            return Limit::perMinute(15)->by($email . '|' . $request->ip());
        });

        RateLimiter::for('verify', function (Request $request) {
            return Limit::perMinute(app()->environment('local', 'testing') ? 120 : 45)
                ->by($request->ip());
        });
    }
}
