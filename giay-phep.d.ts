/** Offline license keys signed with Ed25519. In browsers the same API is on `window.GiayPhep`. */
export as namespace GiayPhep;

export type Code =
  | 'ok' | 'empty' | 'not_a_license' | 'unsupported_format' | 'too_short' | 'typo'
  | 'tampered' | 'wrong_key' | 'wrong_product' | 'revoked' | 'expired' | 'clock' | 'version';
export type CheckName = 'complete' | 'typo' | 'signature' | 'product' | 'revoked' | 'date' | 'version';
export type CheckState = 'pass' | 'fail' | 'skipped' | 'not_checked';

export interface KeyPair {
  /** `gp-pub-...`, ships inside your app. */
  publicKey: string;
  /** `gp-secret-...`, never ships and never leaves the seller. */
  privateKey: string;
}
export interface LicenseInput {
  product: string;
  name?: string;
  /** Email or order id. */
  contact?: string;
  plan?: string;
  features?: string[] | string;
  /** Last valid day, `YYYY-MM-DD` or a Date read in local time. Omit for a license that never expires. */
  expires?: string | Date | null;
  /** `"2"` covers every 2.x.x and everything below it, `"2.5"` covers every 2.5.x. */
  maxVersion?: string;
  /** Defaults to today. */
  issued?: string | Date;
  /** 8 Crockford base32 characters. Random by default. */
  id?: string;
}
export interface License {
  id: string;
  product: string;
  name: string;
  contact: string;
  plan: string;
  features: string[];
  issued: string;
  expires: string | null;
  maxVersion: string | null;
}
export interface VerifyOptions {
  /** One public key, or several while you move from an old pair to a new one. */
  publicKey: string | Uint8Array | Array<string | Uint8Array>;
  /** Compared without regard to case or repeated spaces. Pass `null` to skip the check on purpose. */
  product: string | null;
  /** Your app's version. Without it a version limit in the license is reported in `skipped`. */
  version?: string;
  /** License ids, or the signed text made by `createRevocationList`. */
  revoked?: string[] | string;
  /** Defaults to the clock of the device. */
  now?: Date | string | number;
  /** Language of `message`. Defaults to `vi`. */
  lang?: 'vi' | 'en';
  /** `'js'` forces the bundled verifier even when WebCrypto is there. */
  engine?: 'js';
}
export interface VerifyResult {
  ok: boolean;
  code: Code;
  message: string;
  messages: { vi: string; en: string };
  /** Content of the license, only when its signature is good. */
  license: License | null;
  failedCheck: CheckName | null;
  checks: Array<{ name: CheckName; state: CheckState }>;
  /** Whole days left, `null` when the license never expires. */
  daysLeft?: number | null;
  /** `unreadable` means the signed list was damaged or not yours; the license itself is still judged. */
  revocation?: 'none' | 'checked' | 'unreadable';
  skipped?: CheckName[];
  engine?: 'webcrypto' | 'js';
  /** With `too_short`: how many characters are missing. */
  missing?: number;
  /** With `typo`: the group after `GP1` that looks wrong, or `null` when it cannot be located. */
  group?: number | null;
}

export const VERSION: string;
export const CHECKS: CheckName[];
export function generateKeys(): Promise<KeyPair>;
export function publicKeyOf(privateKey: string): Promise<string>;
export function createLicense(data: LicenseInput, privateKey: string): Promise<{ key: string; license: License }>;
export function verifyLicense(key: string, options: VerifyOptions): Promise<VerifyResult>;
/** Same result without Promise or WebCrypto. Needs BigInt. */
export function verifyLicenseSync(key: string, options: VerifyOptions): VerifyResult;
/** Reads a key WITHOUT checking its signature. For display only, never to unlock. */
export function inspectLicense(key: string): License | null;
export function createRevocationList(ids: Iterable<string>, privateKey: string, options?: { issued?: string | Date }): Promise<string>;
export function canSign(): Promise<boolean>;
export function message(code: Code, params?: Record<string, unknown>, lang?: 'vi' | 'en'): string;
/** Source code of the library itself. */
export function source(): string;
