
export default function Stars({ value }: Readonly<{ value: number }>) {
  return (
    <span className="stars-sand" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <i key={i} className={`bi ${i <= value ? "bi-star-fill" : "bi-star"}`}></i>
      ))}
    </span>
  );
}
