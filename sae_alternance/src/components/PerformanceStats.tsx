import { useEffect, useState } from "react";
import BarChart from "./BarChart.tsx";
import PeriodSelector from "./PeriodSelector.tsx";
import { getPerformance } from "../services/Api";
import type { PerformanceData, Period, SeriesPoint } from "../services/Api";
import { chartLabel, formatDelta, formatDuration, previousLabels } from "../utils/stats";
import { UI_LOCALE } from "../utils/time";

interface PerformanceStatsProps {
  onSessionExpired: () => void;
}

type Metric = "duration_minutes" | "distance_km" | "calories" | "sessions";

const metrics: { key: Metric; label: string; unit: string }[] = [
  { key: "duration_minutes", label: "Time", unit: "min" },
  { key: "distance_km", label: "Distance", unit: "km" },
  { key: "calories", label: "Calories", unit: "kcal" },
  { key: "sessions", label: "Sessions", unit: "sessions" },
];

function Tile({ label, value, delta, previousLabel }: Readonly<{
  label: string;
  value: string;
  delta?: { text: string; className: string } | null;
  previousLabel: string;
}>) {
  return (
    <div className="col-6 col-lg-4">
      <div className="card h-100 shadow-sm">
        <div className="card-body">
          <div className="text-muted text-uppercase small">{label}</div>
          <div className="fs-4 fw-semibold">{value}</div>
          {delta && (
            <div className="small">
              <span className={delta.className}>{delta.text}</span>
              <span className="text-muted"> vs {previousLabel}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function PerformanceStats({ onSessionExpired }: Readonly<PerformanceStatsProps>) {
  const [period, setPeriod] = useState<Period>("week");
  const [metric, setMetric] = useState<Metric>("duration_minutes");
  const [data, setData] = useState<PerformanceData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    getPerformance(period)
      .then((result) => {
        if (cancelled) return;
        setData(result);
        setError(null);
      })
      .catch((err: Error) => {
        if (cancelled) return;
        if (err.message === "Session expired") onSessionExpired();
        else setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => { cancelled = true; };
  }, [period, onSessionExpired]);

  const changePeriod = (p: Period) => {
    setPeriod(p);
    setIsLoading(true);
  };

  const currentMetric = metrics.find((m) => m.key === metric)!;
  const prevLabel = previousLabels[period];

  const renderContent = (d: PerformanceData) => {
    const t = d.totals;
    const p = d.previous;
    const chartData = d.series.map((point: SeriesPoint) => ({
      key: point.key,
      label: chartLabel(period, point.key),
      value: point[metric],
    }));
    const totalDuration = d.by_sport.reduce((sum, s) => sum + s.duration_minutes, 0);

    return (
      <>
        <p className="text-muted">
          {new Date(`${d.start}T00:00:00`).toLocaleDateString(UI_LOCALE)} - {new Date(`${d.end}T00:00:00`).toLocaleDateString(UI_LOCALE)}
        </p>

        {t.sessions === 0 ? (
          <p className="text-muted">No completed activity in this period.</p>
        ) : (
          <>
            <div className="row g-3 mb-4">
              <Tile label="Sessions" value={String(t.sessions)} delta={formatDelta(t.sessions, p.sessions)} previousLabel={prevLabel} />
              <Tile label="Time" value={formatDuration(t.duration_minutes)} delta={formatDelta(t.duration_minutes, p.duration_minutes)} previousLabel={prevLabel} />
              <Tile label="Distance" value={`${t.distance_km} km`} delta={formatDelta(t.distance_km, p.distance_km)} previousLabel={prevLabel} />
              <Tile label="Calories" value={`${t.calories} kcal`} delta={formatDelta(t.calories, p.calories)} previousLabel={prevLabel} />
              <Tile label="Avg heart rate" value={t.avg_heart_rate !== null ? `${t.avg_heart_rate} bpm` : "-"} previousLabel={prevLabel} />
              <Tile label="Avg effort" value={t.avg_effort !== null ? `${t.avg_effort} / 10` : "-"} previousLabel={prevLabel} />
            </div>

            <div className="card shadow-sm mb-4">
              <div className="card-body">
                <div className="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
                  <h6 className="text-muted text-uppercase small mb-0">Progress</h6>
                  <div className="btn-group btn-group-sm">
                    {metrics.map((m) => (
                      <button
                        key={m.key}
                        type="button"
                        className={`btn btn-outline-secondary ${metric === m.key ? "active" : ""}`}
                        onClick={() => setMetric(m.key)}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
                <BarChart data={chartData} unit={currentMetric.unit} labelStep={period === "month" ? 5 : 1} />
              </div>
            </div>

            <div className="row g-3">
              <div className="col-12 col-lg-7">
                <div className="card h-100 shadow-sm">
                  <div className="card-body">
                    <h6 className="text-muted text-uppercase small mb-3">By sport</h6>
                    {d.by_sport.map((s) => (
                      <div key={s.sport_type} className="mb-3">
                        <div className="d-flex justify-content-between small">
                          <span className="fw-semibold">{s.sport_label}</span>
                          <span>
                            {s.sessions} session{s.sessions > 1 ? "s" : ""} · {formatDuration(s.duration_minutes)}
                            {s.distance_km > 0 && ` · ${s.distance_km} km`}
                          </span>
                        </div>
                        <div className="progress" style={{ height: 8 }}>
                          <div className="progress-bar" style={{ width: `${(s.duration_minutes / totalDuration) * 100}%` }}></div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="col-12 col-lg-5">
                <div className="card h-100 shadow-sm">
                  <div className="card-body">
                    <h6 className="text-muted text-uppercase small mb-3">Training plan</h6>
                    {d.plan.planned === 0 ? (
                      <p className="text-muted mb-0">No planned session in this period.</p>
                    ) : (
                      <>
                        <p className="mb-2">
                          <span className="fs-4 fw-semibold">{d.plan.completed} / {d.plan.planned}</span>{" "}
                          planned sessions completed
                        </p>
                        <div className="progress" style={{ height: 10 }}>
                          <div
                            className="progress-bar bg-success"
                            style={{ width: `${(d.plan.completed / d.plan.planned) * 100}%` }}
                          ></div>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </>
    );
  };

  return (
    <div style={{ maxWidth: 960 }}>
      <div className="mb-3">
        <PeriodSelector value={period} onChange={changePeriod} />
      </div>

      {error && <div className="alert alert-danger">{error}</div>}
      {isLoading && !data && <p>Loading...</p>}
      {data && renderContent(data)}
    </div>
  );
}
