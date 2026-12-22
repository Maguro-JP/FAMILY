import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./ui/App";
import { RescueBoundary } from "./ui/Rescue";
import "./ui/style.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RescueBoundary>
      <App />
    </RescueBoundary>
  </StrictMode>,
);
