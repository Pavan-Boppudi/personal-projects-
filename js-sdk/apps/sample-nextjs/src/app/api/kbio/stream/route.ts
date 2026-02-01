import { subscribe } from "../_bus";

export const dynamic = "force-dynamic";

export async function GET(req: Request): Promise<Response> {
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (event: unknown) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      };

      const unsubscribe = subscribe(send);
      const abort = () => {
        unsubscribe();
        try {
          controller.close();
        } catch {
          // ignore
        }
      };

      const signal = req.signal;
      if (signal.aborted) abort();
      else signal.addEventListener("abort", abort, { once: true });

      send({ type: "hello", at: new Date().toISOString() });
    }
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive"
    }
  });
}

