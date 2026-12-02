<?php

namespace App\Support;

use Illuminate\Support\Facades\Crypt;

final class CryptoVault
{
    private const CROCKFORD_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

    public static function opaqueCode(string $prefix, int $length = 8): string
    {
        $bytes = random_bytes($length);
        $alphabetLen = strlen(self::CROCKFORD_ALPHABET);
        $out = '';
        for ($i = 0; $i < $length; $i++) {
            $out .= self::CROCKFORD_ALPHABET[ord($bytes[$i]) % $alphabetLen];
        }
        return $prefix . '-' . $out;
    }

    /**
     * Generates a 144-bit CSPRNG opaque URL-safe verification token (>128 bits required by SRS §9)
     * and its SHA-256 storage hash.
     *
     * @return array{raw_token: string, token_hash: string, encrypted_token: string}
     */
    public static function generateQrVerificationToken(): array
    {
        $raw = rtrim(strtr(base64_encode(random_bytes(18)), '+/', '-_'), '=');
        return [
            'raw_token' => $raw,
            'token_hash' => hash('sha256', $raw),
            'encrypted_token' => Crypt::encryptString($raw),
        ];
    }

    /**
     * Normalizes an identifier in memory and computes a keyed HMAC-SHA256 digest
     * using a secret held outside the database (SRS §6).
     */
    public static function blindIndex(string $type, string $rawValue): string
    {
        $normalized = strtoupper(preg_replace('/[\s\-]+/', '', trim($rawValue)) ?? '');
        $secret = (string) config('agcn.identifier_hmac_secret');
        $version = (string) config('agcn.identifier_hmac_key_version', 'v1');

        return hash_hmac('sha256', $version . '|' . strtolower($type) . '|' . $normalized, $secret);
    }

    public static function maskIdentifier(string $rawValue): string
    {
        $clean = preg_replace('/\s+/', '', trim($rawValue)) ?? '';
        $len = strlen($clean);
        if ($len <= 4) {
            return str_repeat('*', $len);
        }
        return str_repeat('*', max(4, $len - 4)) . substr($clean, -4);
    }

    public static function encryptField(?string $value): ?string
    {
        if ($value === null || trim($value) === '') {
            return null;
        }
        return Crypt::encryptString(trim($value));
    }

    public static function decryptField(?string $ciphertext): ?string
    {
        if ($ciphertext === null || $ciphertext === '') {
            return null;
        }
        return Crypt::decryptString($ciphertext);
    }
}
