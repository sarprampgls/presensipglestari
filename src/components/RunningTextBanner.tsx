const RUNNING_TEXT = 'Bekerja benar dan benar-benar bekerja cepat';

/**
 * Running text banner (Industrial Editorial Utility).
 * Berhenti saat di-hover dan tampil statis bila pengguna mengaktifkan prefers-reduced-motion.
 */
export function RunningTextBanner() {
  return (
    <div
      className="ls-marquee-container bg-primary text-white border-b border-primary-hover overflow-hidden select-none"
      role="region"
      aria-label="Pengumuman motto kerja"
    >
      <div className="ls-marquee-track h-8 flex items-center text-xs font-semibold tracking-wide whitespace-nowrap">
        <span className="inline-flex items-center px-6">
          <span>{RUNNING_TEXT}</span>
          <span className="mx-6 opacity-50" aria-hidden="true">
            •
          </span>
          <span className="ls-marquee-dup">{RUNNING_TEXT}</span>
          <span className="ls-marquee-dup mx-6 opacity-50" aria-hidden="true">
            •
          </span>
        </span>
        <span
          className="ls-marquee-dup inline-flex items-center px-6"
          aria-hidden="true"
        >
          <span>{RUNNING_TEXT}</span>
          <span className="mx-6 opacity-50">•</span>
          <span>{RUNNING_TEXT}</span>
          <span className="mx-6 opacity-50">•</span>
        </span>
      </div>
    </div>
  );
}
