import { serve } from "bun";
import index from "./index.html";

const server = serve({
  port: Number(process.env.FRONTEND_PORT ?? 5174),
  routes: {
    "/api/*": req => {
      const url = new URL(req.url);
      url.host = "127.0.0.1:" + (process.env.PORT ?? "3001");
      return fetch(new Request(url, req));
    },
    "/*": index,
  },
  development: process.env.NODE_ENV !== "production" && { hmr: true },
});

console.log(`SquadTrip running at ${server.url}`);
