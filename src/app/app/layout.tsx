import { cookies } from "next/headers";
import { Protected } from "@/components/protected";
import { ManagerProvider } from "@/components/taskmanager/provider";
import { querySchema, timeZoneCookie } from "@/lib/model";
import { readManager } from "@/lib/taskmanager/server";

export const dynamic = "force-dynamic";
export const metadata = { title: { absolute: "TaskManager" } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Protected>
      {async (session) => {
        const zone = querySchema.shape.zone.safeParse((await cookies()).get(timeZoneCookie)?.value);
        const initialData = await readManager(session, zone.success ? zone.data : "UTC");
        return (
          <ManagerProvider initialData={initialData} key={session.userId}>
            {children}
          </ManagerProvider>
        );
      }}
    </Protected>
  );
}
