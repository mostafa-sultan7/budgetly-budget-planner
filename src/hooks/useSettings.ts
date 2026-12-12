import { usePreference } from '@/hooks/usePreference';
import { DEFAULT_CURRENCY, getCurrency } from '@/lib/money';

export function useCurrency() {
  const [code, setCode, ready] = usePreference<string>('currency', DEFAULT_CURRENCY);
  return { currency: getCurrency(code), code, setCode, ready };
}

export function useOnboardingDone() {
  return usePreference<boolean>('onboardingDone', false);
}
