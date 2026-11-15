type Props = { className?: string };

export default function BrandLogo({ className = "" }: Props) {
  return <img src="/binary-academy-logo.png" alt="Binary Academy" className={`brand-logo-motion object-contain ${className}`}/>;
}
