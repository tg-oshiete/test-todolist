import { querySchema } from "@/lib/model";
import { failure, identify, json, readPost } from "@/lib/server";
import { mutation } from "@/lib/taskmanager/model";
import { readManager, writeManager } from "@/lib/taskmanager/server";

export async function GET(request: Request) {
  try {
    const session = await identify(true, request.headers.get("x-listok-account"));
    const zone = querySchema.shape.zone.parse(
      new URL(request.url).searchParams.get("zone") ?? "UTC",
    );
    return json(await readManager(session, zone));
  } catch (e) {
    return failure(e);
  }
}
export async function POST(request: Request) {
  try {
    const session = await identify(true, request.headers.get("x-listok-account"));
    return json(await writeManager(session, mutation.parse(await readPost(request))));
  } catch (e) {
    return failure(e);
  }
}
