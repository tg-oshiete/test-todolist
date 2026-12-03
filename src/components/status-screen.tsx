import { AccessShell } from "./access-shell";
export function StatusScreen({
  title,
  message,
  children,
}: {
  title: string;
  message: string;
  children?: React.ReactNode;
}) {
  return (
    <AccessShell>
      <section className="tm-access-card">
        <h1>{title}</h1>
        <p className="tm-access-description">{message}</p>
        {children}
      </section>
    </AccessShell>
  );
}
