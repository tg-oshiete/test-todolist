import Link from "next/link";
export function Mark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <i />
      <b />
    </span>
  );
}
export function Brand() {
  return (
    <Link className="brand" href="/" aria-label="Листок, главная">
      <Mark />
      Листок
    </Link>
  );
}
