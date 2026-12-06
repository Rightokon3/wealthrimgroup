// Browser-only: loads Flutterwave's inline checkout script once.
// Usage: await loadFlutterwaveScript(); (window as any).FlutterwaveCheckout({...})
let loading: Promise<void> | null = null;

export function loadFlutterwaveScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('Not in a browser'));
  if ((window as any).FlutterwaveCheckout) return Promise.resolve();
  if (loading) return loading;
  loading = new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://checkout.flutterwave.com/v3.js';
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => { loading = null; reject(new Error('Could not load the payment window. Check your connection and try again.')); };
    document.head.appendChild(s);
  });
  return loading;
}