import Link from "next/link";
import { SearchX } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-[70dvh] flex flex-col items-center justify-center text-center px-6">
      <div className="w-20 h-20 rounded-3xl bg-brand-green-dark text-brand-gold flex items-center justify-center shadow-lg">
        <SearchX size={38} />
      </div>
      <h1 className="mt-6 text-7xl font-black text-brand-green-dark leading-none">404</h1>
      <p className="mt-3 text-lg font-bold text-gray-900">Page not found</p>
      <p className="mt-1 text-sm text-gray-500">This page does not exist in the admin panel.</p>
      <Link
        href="/"
        className="mt-7 rounded-xl bg-brand-green-dark px-6 py-3 text-sm font-bold text-white transition hover:brightness-110"
      >
        Back to Dashboard
      </Link>
    </div>
  );
}
