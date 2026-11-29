import { useState } from 'react';
import { Backpack, BookOpen, Coffee, KeyRound, Laptop, Package } from 'lucide-react';
import { ItemCategory } from '../types/campus';

interface ItemImageProps {
  src?: string;
  alt: string;
  category: ItemCategory;
  className?: string;
}

function getCategoryIcon(category: ItemCategory) {
  switch (category) {
    case 'Electronics':
      return Laptop;
    case 'Bags & Backpacks':
      return Backpack;
    case 'Keys & ID Cards':
      return KeyRound;
    case 'Drinkware & Accessories':
      return Coffee;
    case 'Books & Notes':
      return BookOpen;
    default:
      return Package;
  }
}

export function ItemImage({ src, alt, category, className = '' }: ItemImageProps) {
  const [hasError, setHasError] = useState(false);
  const Icon = getCategoryIcon(category);

  if (!src || hasError) {
    return (
      <div
        className={`relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-[#F8F9F7] text-[#292D32]/65 ${className}`}
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-60"
          style={{
            backgroundImage:
              'radial-gradient(circle at 22% 22%, rgba(22,142,106,0.08), transparent 55%), radial-gradient(circle at 80% 80%, rgba(251,176,59,0.09), transparent 50%)',
          }}
        />
        <div className="relative z-10 flex flex-col items-center gap-2 transition-transform duration-300 ease-out group-hover:scale-105">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-[#B4B6B7]/50 bg-[#FFFFFF] text-[#168E6A]">
            <Icon className="h-6 w-6 stroke-[1.75]" />
          </div>
          <span className="text-xs font-medium text-[#292D32]/70">{category}</span>
        </div>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={`h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.04] ${className}`}
    />
  );
}
