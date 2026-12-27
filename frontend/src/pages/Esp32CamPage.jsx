import Camera from "../components/Camera";
import {useState} from "react";
import InnerPageNavbar from "../components/InnerPageNavbar";

import { ROUTES } from "../utils/routing";
import bgWaveImage from "../assets/background13.jpeg";
import "../App.css";
import "./ModulePages.css";

export default function Esp32CamPage({ onNavigate }) {
  const [stream, setStream] = useState("");
  const [streamError, setStreamError] = useState("");
  return (
    <div
      className="module-page"
      style={{
        minHeight: "100vh",
        backgroundImage: `linear-gradient(rgba(3, 10, 35, 0.25), rgba(5, 17, 48, 0.35)), url(${bgWaveImage})`,
        backgroundSize: "cover",
        backgroundPosition: "center",
        backgroundRepeat: "no-repeat",
        backgroundAttachment: "fixed",
      }}
    >
      <InnerPageNavbar currentPath={ROUTES.ESP32_CAM} onNavigate={onNavigate} />

      <main className="module-page-main">
        <section className="module-page-heading">
          <h1>ESP32-CAM</h1>
          <p>
            ESP32-CAM hardware streaming is
            available only when its network stream is connected.
          </p>
        </section>

        <section className="ocean">
          <h2>Device preview</h2>
          <p>
            Use a trusted ESP32 MJPEG address. This preview is separate from
            local webcam analysis.
          </p>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const url = new URL(event.currentTarget.elements.address.value);
              if (!["http:", "https:"].includes(url.protocol))
                return setStreamError("Use an HTTP or HTTPS stream.");
              setStreamError("");
              setStream(url.href);
            }}
          >
            <input
              className="thread-search"
              type="url"
              name="address"
              aria-label="ESP32 stream URL"
              required
              placeholder="http://192.168.4.1:81/stream"
            />
            <button>Connect device</button>
            {stream && (
              <button type="button" onClick={() => setStream("")}>
                Disconnect
              </button>
            )}
          </form>
          {stream && (
            <img
              src={stream}
              referrerPolicy="no-referrer"
              alt="ESP32 camera preview"
              onError={() => {
                setStream("");
                setStreamError(
                  "Stream unavailable. Check the address and network.",
                );
              }}
            />
          )}
          <p role="status">{streamError}</p>
        </section>
        <Camera title="Laptop webcam" />
        <button className="module-nav-button" onClick={()=>onNavigate(ROUTES.EMOTIONAL_INSIGHTS)}>View expression history in Emotional Insights</button>
      </main>
    </div>
  );
}
