import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { SiteProvider } from "./app/SiteContext.tsx";
import { resolveSite } from "./sites/registry.ts";
import "./styles/tokens.css";
import "./styles/base.css";

const site = resolveSite(window.location.hostname);
const router = createBrowserRouter(site.routes);

document.title = site.title;

const container = document.getElementById("root");
if (container === null) {
  throw new Error("找不到 #root 挂载点");
}

createRoot(container).render(
  <StrictMode>
    <SiteProvider site={site}>
      <RouterProvider router={router} />
    </SiteProvider>
  </StrictMode>,
);
