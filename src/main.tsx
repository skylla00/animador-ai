import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error('Element with id "root" was not found.');
}

document.documentElement.style.margin = "0";
document.body.style.margin = "0";
document.body.style.overflow = "hidden";

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
