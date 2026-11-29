// API-only app: there are no pages, so the root answers with a status instead of a 404.
export function GET() {
  return Response.json({
    name: "craft-api",
    status: "ok",
    inngest: {
      endpoint: "/api/inngest",
      devDashboard: "http://localhost:8288",
    },
  });
}
