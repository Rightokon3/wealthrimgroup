// Works out which Nigerian banks an account number could belong to, so the user does not have to
// hunt through a long bank list. Safe to use in the browser (no secrets).
//
// Every Nigerian bank account number (NUBAN) has a check digit at the end. It is calculated from the
// bank's code plus the first 9 digits, so an account number can only be valid for a few banks.
// Standard: CBN "Revised Standards on NUBAN" (15-digit method).

const WEIGHTS = [3, 7, 3, 3, 7, 3, 3, 7, 3, 3, 7, 3, 3, 7, 3];

function normaliseBankCode(code: string) {
  if (code.length === 3) return '000' + code;
  if (code.length === 5) return '9' + code;
  return code; // 6 digits already
}

export function isValidNubanForBank(accountNumber: string, bankCode: string): boolean {
  if (!/^\d{10}$/.test(accountNumber) || !/^\d{3,6}$/.test(bankCode)) return false;
  const digits = normaliseBankCode(bankCode) + accountNumber.slice(0, 9);
  if (digits.length !== 15) return false;
  const sum = digits.split('').reduce((t, d, i) => t + Number(d) * WEIGHTS[i], 0);
  return (10 - (sum % 10)) % 10 === Number(accountNumber[9]);
}

// Mobile-money style banks give accounts that are often the owner's phone number (without the leading 0),
// which does not follow the check-digit rule.
const FINTECH_NAME = /opay|paycom|palmpay|kuda|moniepoint/i;

// The banks people really use. Only these are suggested, so the list stays short.
const POPULAR_NAME = /^(access bank|gtbank|guaranty trust|gtco|first bank|firstbank|united bank for africa|uba|zenith|fidelity|sterling|wema|union bank|stanbic|fcmb|first city monument|polaris|ecobank|keystone|unity bank|providus|jaiz|titan|globus|optimus|parallex|premium trust|signature|sparkle|taj|lotus|suntrust|standard chartered|citibank)/i;

const MAX_SUGGESTIONS = 5;

/**
 * Returns at most 5 banks the account number most probably belongs to.
 * The number's check digit rules out most banks; of what is left we keep only well-known banks.
 * Numbers that start with 7, 8 or 9 are usually phone numbers, so mobile-money banks come first for those.
 */
export function candidateBanks<T extends { name: string; code: string }>(accountNumber: string, banks: T[]) {
  if (!/^\d{10}$/.test(accountNumber)) return { likely: [] as T[], fintech: [] as T[] };

  const fintech = banks.filter(b => FINTECH_NAME.test(b.name));
  const traditional = banks.filter(b =>
    !FINTECH_NAME.test(b.name) && POPULAR_NAME.test(b.name.trim()) && isValidNubanForBank(accountNumber, b.code));

  const phoneLike = /^[789]/.test(accountNumber);
  const ordered = phoneLike ? [...fintech, ...traditional] : [...traditional, ...fintech];
  return { likely: ordered.slice(0, MAX_SUGGESTIONS), fintech: [] as T[] };
}