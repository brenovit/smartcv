import type { Plugin, ViteDevServer, PreviewServer } from "vite";
import type { IncomingMessage, ServerResponse } from "node:http";
import { VersionDatabase } from "./versionDb.ts";
import type { CreateVersionPayload } from "../src/versioning/types.ts";

function parseJsonBody<T>(req: IncomingMessage): Promise<T> {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
    });
    req.on("end", () => {
      try {
        if (!body.trim()) {
          resolve({} as T);
        } else {
          resolve(JSON.parse(body) as T);
        }
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", (err) => reject(err));
  });
}

function sendJson(res: ServerResponse, status: number, data: unknown) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(data));
}

export function versionPlugin(): Plugin {
  const versionDb = new VersionDatabase();

  function registerMiddleware(server: ViteDevServer | PreviewServer) {
    server.middlewares.use(async (req, res, next) => {
      const url = req.url || "";

      // Only handle requests starting with /api/versions
      if (!url.startsWith("/api/versions")) {
        return next();
      }

      const method = req.method?.toUpperCase();
      const pathAfterApi = url.replace(/^\/api\/versions\/?/, "").split("?")[0];

      try {
        // GET /api/versions
        if (method === "GET" && (pathAfterApi === "" || pathAfterApi === "/")) {
          const versions = versionDb.getAllVersions();
          return sendJson(res, 200, versions);
        }

        // GET /api/versions/latest
        if (method === "GET" && pathAfterApi === "latest") {
          const latest = versionDb.getLatestVersion();
          return sendJson(res, 200, latest || null);
        }

        // GET /api/versions/:id
        if (method === "GET" && /^\d+$/.test(pathAfterApi)) {
          const id = parseInt(pathAfterApi, 10);
          const version = versionDb.getVersionById(id);
          if (!version) {
            return sendJson(res, 404, { error: `Version #${id} not found` });
          }
          return sendJson(res, 200, version);
        }

        // POST /api/versions
        if (method === "POST" && (pathAfterApi === "" || pathAfterApi === "/")) {
          const body = await parseJsonBody<CreateVersionPayload>(req);
          if (!body || typeof body.adocContent !== "string" || typeof body.cssContent !== "string") {
            return sendJson(res, 400, {
              error: "Missing required fields: adocContent and cssContent must be strings",
            });
          }

          const created = versionDb.createVersion(body);
          return sendJson(res, 201, created);
        }

        // DELETE /api/versions/:id
        if (method === "DELETE" && /^\d+$/.test(pathAfterApi)) {
          const id = parseInt(pathAfterApi, 10);
          const deleted = versionDb.deleteVersion(id);
          if (!deleted) {
            return sendJson(res, 404, { error: `Version #${id} not found` });
          }
          return sendJson(res, 200, { success: true, id });
        }

        // Unhandled /api/versions route
        return sendJson(res, 404, { error: "Unknown version API route" });
      } catch (err: any) {
        console.error("[versionPlugin] Error handling version request:", err);
        return sendJson(res, 500, { error: err?.message || "Internal server error" });
      }
    });
  }

  return {
    name: "smartcv-version-plugin",
    configureServer(server) {
      registerMiddleware(server);
    },
    configurePreviewServer(server) {
      registerMiddleware(server);
    },
  };
}
