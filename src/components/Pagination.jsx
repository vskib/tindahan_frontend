export default function Pagination({ page, pageSize, total, onPage }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize) return total > 0 ? <div className="text-base-content/60 text-sm">{total} {total === 1 ? 'item' : 'mga item'}</div> : null;
  return (
    <nav className="flex items-center justify-between" aria-label="Mga pahina">
      <span className="text-base-content/60 text-sm">{total} mga item · Pahina {page} sa {pages}</span>
      <div className="join">
        <button className="btn btn-outline btn-sm join-item" disabled={page <= 1} onClick={() => onPage(page - 1)}>‹ Nakaraan</button>
        <button className="btn btn-outline btn-sm join-item" disabled={page >= pages} onClick={() => onPage(page + 1)}>Susunod ›</button>
      </div>
    </nav>
  );
}
