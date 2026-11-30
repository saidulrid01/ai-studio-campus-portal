interface AfmcLogoProps {
  size?: 'sm' | 'lg';
}

/** Official Armed Forces Medical College (AFMC) emblem with graceful styling. */
export default function AfmcLogo({ size = 'sm' }: AfmcLogoProps) {
  return (
    <div className={`afmc-emblem ${size === 'lg' ? 'is-lg' : 'is-sm'}`}>
      <img
        src="/afmc-logo.svg"
        alt="AFMC Official Emblem"
        className="afmc-emblem-img"
      />
    </div>
  );
}
