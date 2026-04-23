type FlaggedItem = {
  id: string;
  reason: string;
  status: string;
  source: string;
  originalContent: string;
  toxicityScore?: number | null;
  createdAt: string;
};

export function FlaggedPanel({
  visible,
  items,
  onReview
}: {
  visible: boolean;
  items: FlaggedItem[];
  onReview: (id: string, status: "REVIEWED" | "DISMISSED") => Promise<void>;
}) {
  if (!visible) {
    return null;
  }

  return (
    <section className="flagged-panel">
      <div className="logs-head">
        <h2>Flagged Messages</h2>
      </div>
      <div className="flagged-list">
        {items.map((item) => (
          <div key={item.id} className="flagged-item">
            <div className="flagged-meta">
              <strong>{item.source}</strong>
              <span>{item.reason}</span>
              <span>Status: {item.status}</span>
              <time>{new Date(item.createdAt).toLocaleString()}</time>
            </div>
            <p>{item.originalContent}</p>
            {typeof item.toxicityScore === "number" ? <p>Score: {item.toxicityScore.toFixed(2)}</p> : null}
            <div className="flagged-actions">
              <button onClick={() => onReview(item.id, "REVIEWED")}>Mark reviewed</button>
              <button onClick={() => onReview(item.id, "DISMISSED")}>Dismiss</button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
