import type { APIRoute } from "astro";

// Runs in the Worker on every request; everything else on the site is static.
export const prerender = false;

/**
 * The CV Google Doc, shared as "Anyone with the link can view". Not a secret:
 * it's the ID from the doc's share link (docs.google.com/document/d/<ID>/edit).
 */
const CV_DOC_ID = "1WCkKIUx9BqC5_8RVd2mat1xa5R0DbQQ-7pXpMeFhY-Q";

/** Exports the CV as a PDF on each request, so the download is always the latest version. */
export const GET: APIRoute = async () => {
  const response = await fetch(`https://docs.google.com/document/d/${CV_DOC_ID}/export?format=pdf`, {
    cache: "no-store",
  });

  const isPdf = response.headers.get("content-type")?.startsWith("application/pdf");
  if (!response.ok || !isPdf) {
    // A non-public doc redirects to a Google sign-in page (HTML) instead of a PDF.
    console.error("CV export failed", response.status, response.headers.get("content-type"));
    return new Response("Error fetching CV", { status: 502 });
  }

  return new Response(response.body, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="rafeejenkins-cv.pdf"',
      "Cache-Control": "no-store",
    },
  });
};
