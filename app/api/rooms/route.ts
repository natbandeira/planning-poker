import { body, handle, json } from "@/lib/api";
import { createRoom } from "@/lib/room";

export const dynamic = "force-dynamic";

export const POST = handle(async (req: Request) => {
  const b = await body(req);
  const room = await createRoom({ name: b.name, sprint: b.sprint });
  return json(room, 201);
});
