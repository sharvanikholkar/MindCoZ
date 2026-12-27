import { useCallback, useEffect, useState } from "react";
import { wellbeingRequest } from "../services/api";
import Camera from "./Camera";

// Human emits fear and surprise. Camera normalizes those labels before saving.
const webcam = [
  "SAD",
  "NEUTRAL",
  "HAPPY",
  "DISGUST",
  "ANGRY",
  "SURPRISED",
  "FEARFUL",
];
const percent = (value) => value.toFixed(1) + "%";
export default function Observations() {
  const [data, setData] = useState(null);
  const refresh = useCallback(
    async () => setData(await wellbeingRequest("observations")),
    [],
  );
  useEffect(() => {
    const initial = setTimeout(refresh, 0);
    const timer = setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    return () => {
      clearTimeout(initial);
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [refresh]);
  return (
    <>
      <div className="signal-grid">
        <Camera onSave={refresh} />
        <section className="ocean">
          <small>CAMERA &middot; LAST 7 DAYS</small>
          <h2>Expression history</h2>
          <p>
            Expressions are estimates. Your own check-ins, chat and sensors are
            separate.
          </p>
          {data?.total ? (
            <div className="signal-stats">
              <div>
                Observations<strong>{data.total}</strong>
              </div>
              <div>
                Latest<strong>{data.latest}</strong>
              </div>
              <div>
                Most frequent<strong>{data.most_frequent.join(", ")}</strong>
              </div>
              <div>
                Positive expressions (happy + excited)
                <strong>{percent(data.positive)}</strong>
              </div>
            </div>
          ) : (
            <p role="status">
              {data?.error ||
                (data
                  ? "Save your first estimate to see your expression history."
                  : "Loading...")}
            </p>
          )}
        </section>
      </div>
      {data?.total > 0 && (
        <>
          <div className="signal-grid">
            <section className="ocean">
              <h2>Expression distribution</h2>
              {Object.entries(data.distribution)
                .filter(([key, value]) => webcam.includes(key) || value > 0)
                .sort((a, b) => b[1] - a[1])
                .map(([label, value]) => (
                  <div key={label} className="distribution">
                    {label}
                    <progress aria-label={label} max="100" value={value} />
                    {percent(value)}
                  </div>
                ))}
              <p>
                This webcam model does not estimate calm, stressed, confused or
                excited. Those labels appear only for existing records from
                other models.
              </p>
            </section>
            <section className="ocean">
              <h2>Daily observations</h2>
              {Object.entries(data.daily)
                .sort(([a], [b]) => b.localeCompare(a))
                .map(([date, counts]) => (
                  <div key={date}>
                    <strong>
                      {new Date(date + "T12:00:00").toLocaleDateString()}{" "}
                      &middot;{" "}
                      {Object.values(counts).reduce((a, b) => a + b, 0)}
                    </strong>
                    <div className="timeline">
                      {Object.entries(counts).map(([label, count]) => (
                        <span key={label} style={{ flex: count }}>
                          {label} {count}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
            </section>
          </div>
          <section className="ocean estimates">
            <h2>Recent estimates</h2>
            <div className="recent">
              {data.records.map((row) => (
                <div key={row.id}>
                  <time dateTime={row.created_at}>
                    {new Date(row.created_at).toLocaleString()}
                  </time>
                  <strong>{row.label}</strong>
                  <span>
                    {row.confidence == null
                      ? "No score"
                      : percent(row.confidence * 100)}
                  </span>
                  <span>{row.source}</span>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </>
  );
}
