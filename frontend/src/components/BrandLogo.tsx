import { Building2 } from 'lucide-react';

// One logo, drawn in code with a Lucide icon, used in the header and footer.
// No image file means no broken <img> and no path problems on Vercel.
interface BrandLogoProps {
  size?: 'sm' | 'md';
  dark?: boolean;
}

export default function BrandLogo({ size = 'md', dark = false }: BrandLogoProps) {
  const box = size === 'sm' ? 'w-9 h-9 rounded-lg' : 'w-10 h-10 rounded-xl';
  return (
    <span className="flex items-center gap-3">
      <span
        className={`${box} bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-md shadow-indigo-500/30`}
        aria-hidden="true"
      >
        <Building2 className="w-5 h-5 text-white" />
      </span>
      <span
        className={`text-xl font-bold ${dark ? 'text-white' : 'text-gray-900'}`}
        style={{ fontFamily: "'Space Grotesk', sans-serif" }}
      >
        Trouble Trackers
      </span>
    </span>
  );
}
