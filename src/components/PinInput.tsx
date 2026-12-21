import { useEffect, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

interface PinInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  autoFocus?: boolean;
  placeholder?: string;
  autoComplete?: 'current-password' | 'new-password';
  hint?: string;
}

/**
 * Kolom PIN 6 angka memakai keyboard angka bawaan sistem (tanpa keypad virtual),
 * dengan tombol mata (Eye/EyeOff) yang otomatis menutup saat aplikasi ke latar belakang.
 */
export function PinInput({
  id,
  label,
  value,
  onChange,
  disabled = false,
  autoFocus = false,
  placeholder = '••••••',
  autoComplete = 'current-password',
  hint,
}: PinInputProps) {
  const [visible, setVisible] = useState(false);

  // PRD 3.3 & 8.4: PIN disembunyikan otomatis saat aplikasi masuk latar belakang
  useEffect(() => {
    const hidePin = () => setVisible(false);
    const onVisibilityChange = () => {
      if (document.visibilityState !== 'visible') {
        hidePin();
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('blur', hidePin);
    window.addEventListener('pagehide', hidePin);

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('blur', hidePin);
      window.removeEventListener('pagehide', hidePin);
    };
  }, []);

  return (
    <div>
      <label
        htmlFor={id}
        className="block text-sm font-semibold text-ink mb-1.5"
      >
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          name={id}
          type={visible ? 'text' : 'password'}
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={6}
          autoComplete={autoComplete}
          autoFocus={autoFocus}
          disabled={disabled}
          value={value}
          placeholder={placeholder}
          onChange={(e) => {
            const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 6);
            onChange(digitsOnly);
          }}
          className="min-h-[46px] w-full pl-3.5 pr-12 rounded-md border border-line bg-surface text-ink font-mono tabular-nums text-lg tracking-[0.28em] placeholder:tracking-[0.28em] placeholder:text-muted/60 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:bg-canvas disabled:text-muted"
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          disabled={disabled}
          aria-label={visible ? 'Sembunyikan PIN' : 'Tampilkan PIN'}
          aria-pressed={visible}
          className="absolute right-0.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-md text-muted hover:text-ink hover:bg-canvas/70 focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-50"
        >
          {visible ? (
            <EyeOff className="w-5 h-5" aria-hidden="true" />
          ) : (
            <Eye className="w-5 h-5" aria-hidden="true" />
          )}
        </button>
      </div>
      {hint ? <p className="text-xs text-muted mt-1.5">{hint}</p> : null}
    </div>
  );
}
