"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

export type Brand = "CHOCOFY" | "STREETFIT";

const BRANDS = {
  CHOCOFY: { src: "/chocofy-logo.jpg", alt: "Chocofy – Chocolate Wholesale", width: 800, height: 292 },
  STREETFIT: { src: "/streetfit-logo.jpg", alt: "Street Fit – Clothing", width: 800, height: 206 },
} as const;

export function BrandLogo({ brand, className = "", priority = false }: { brand: Brand; className?: string; priority?: boolean }) {
  const b = BRANDS[brand];
  return <Image src={b.src} alt={b.alt} width={b.width} height={b.height} priority={priority} className={className} />;
}

/** Header logo: Chocofy on chocolate pages, Street Fit everywhere else (home and textiles). */
export function HeaderBrand() {
  const path = usePathname();
  const choc = path.startsWith("/chocolates") || path.startsWith("/investments");
  return (
    <Link href="/" className="flex items-center">
      <BrandLogo brand={choc ? "CHOCOFY" : "STREETFIT"} priority className="h-10 w-auto rounded-lg ring-2 ring-white/30" />
    </Link>
  );
}
