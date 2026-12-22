"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="page words">
      <h1>Something broke down here</h1>
      <button type="button" className="button main" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
