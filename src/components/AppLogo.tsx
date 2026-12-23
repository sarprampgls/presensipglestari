interface AppLogoProps {
  /** Kelas ukuran Tailwind, contoh "h-10 w-10". */
  className?: string;
}

/** Logo LS Pabrik Gula Lestari, gambar yang sama dengan ikon aplikasi terpasang. */
export function AppLogo({ className = 'h-10 w-10' }: AppLogoProps) {
  return (
    <img
      src={`${import.meta.env.BASE_URL}icons/icon-lestari-192.png`}
      alt=""
      aria-hidden="true"
      className={`${className} shrink-0 object-contain`}
    />
  );
}
