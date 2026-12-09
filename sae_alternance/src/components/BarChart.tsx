interface BarChartProps {
  data: { key: string; label: string; value: number }[];
  unit: string;
  height?: number;
  labelStep?: number;
}


export default function BarChart({ data, unit, height = 160, labelStep = 1 }: Readonly<BarChartProps>) {
  const max = Math.max(...data.map((d) => d.value), 0);

  return (
    <div>
      <div className="d-flex align-items-end" style={{ height, gap: 3 }}>
        {data.map((d) => (
          <div
            key={d.key}
            className="flex-fill h-100 d-flex flex-column justify-content-end"
            title={`${d.label}: ${d.value} ${unit}`}
          >
            <div
              className="bg-primary rounded-top"
              style={{ height: max > 0 ? `${(d.value / max) * 100}%` : 0, minHeight: d.value > 0 ? 3 : 0 }}
            ></div>
          </div>
        ))}
      </div>
      <div className="d-flex border-top mt-1 pt-1" style={{ gap: 3 }}>
        {data.map((d, i) => (
          <div key={d.key} className="flex-fill text-center text-muted" style={{ fontSize: 11, minWidth: 0 }}>
            {i % labelStep === 0 ? d.label : ""}
          </div>
        ))}
      </div>
    </div>
  );
}
