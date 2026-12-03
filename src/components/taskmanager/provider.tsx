"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { errorText, postJson, requestJson, RequestError } from "@/lib/http";
import { applyDelta, type Delta, type ManagerData, type Mutation } from "@/lib/taskmanager/model";

type Context = {
  data: ManagerData;
  error: string;
  refresh: () => Promise<void>;
  save: (change: Mutation) => Promise<Delta>;
};
const ManagerContext = createContext<Context | null>(null);
export function useBoard() {
  const value = useContext(ManagerContext);
  if (!value) throw new Error("Рабочее пространство недоступно.");
  return value;
}
export function ManagerProvider({
  children,
  initialData,
}: {
  children: ReactNode;
  initialData: ManagerData;
}) {
  const [data, setData] = useState(initialData);
  const userId = initialData.currentUser;
  const [error, setError] = useState("");
  const sequence = useRef(0);
  const refresh = useCallback(() => {
    const ticket = ++sequence.current;
    return requestJson<ManagerData>(
      "/api/workspace/board?zone=" +
        encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"),
      { headers: { "X-Listok-Account": userId } },
    )
      .then((next) => {
        if (sequence.current !== ticket) return;
        setData(next);
        setError("");
      })
      .catch((e: unknown) => {
        if (sequence.current === ticket) setError(errorText(e));
      });
  }, [userId]);
  useEffect(() => {
    // A first visit directly to the board can arrive before the timezone cookie exists.
    if (initialData.zone !== Intl.DateTimeFormat().resolvedOptions().timeZone) void refresh();
    const visible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const handle = window.setInterval(visible, 60000);
    window.addEventListener("focus", visible);
    document.addEventListener("visibilitychange", visible);
    return () => {
      window.clearInterval(handle);
      window.removeEventListener("focus", visible);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [refresh, initialData.zone]);
  async function save(change: Mutation) {
    try {
      const delta = await postJson<Delta>("/api/workspace/board", change, {
        "X-Listok-Account": userId,
      });
      ++sequence.current;
      setData((prev) => applyDelta(prev, delta));
      setError("");
      if ("deletedProject" in delta) void refresh();
      return delta;
    } catch (e) {
      if (e instanceof RequestError && e.status === 409) void refresh();
      throw e;
    }
  }
  return (
    <ManagerContext.Provider value={{ data, error, refresh, save }}>
      {children}
    </ManagerContext.Provider>
  );
}
