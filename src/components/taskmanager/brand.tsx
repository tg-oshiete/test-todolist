import Link from "next/link";
import { CheckCheck } from "lucide-react";
export function ManagerBrand({ href }: { href: string }) {
  return (
    <Link href={href} className="c-brand">
      <span className="c-brand-mark">
        <CheckCheck size={24} />
      </span>
      <strong>TaskManager</strong>
    </Link>
  );
}
