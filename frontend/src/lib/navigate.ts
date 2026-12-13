import { useCallback } from "react";
import { useNavigate as useRouterNavigate } from "react-router-dom";

/**
 * `navigate(route)` in the preview posted a message to the host. Here it is
 * real routing, so the route slug the screen was written against has to
 * become the router path the scaffold mounted it at. This mirrors
 * `route_to_url_path` on the Python side; the two must agree or a link goes
 * nowhere.
 */
export function toPath(route: string): string {
  const trimmed = route.trim().replace(/^\/+|\/+$/g, "");
  if (!trimmed) return "/";
  return (
    "/" +
    trimmed
      .split("/")
      .map((segment) =>
        segment.startsWith(":")
          ? segment
          : segment
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, "-")
              .replace(/^-|-$/g, ""),
      )
      .join("/")
  );
}

export function useNavigate(): (route: string) => void {
  const navigate = useRouterNavigate();
  // The same function on every render, so a screen can list it in a hook's dependencies
  // (for example the Moderation queue's load) without that hook running again each render.
  return useCallback((route: string) => navigate(toPath(route)), [navigate]);
}
