export const ErrorAlert = ({ error, onRetry }) => error ? (
  <div className="alert alert-error flex items-center justify-between" role="alert">
    <span>{error.message ?? String(error)}</span>
    {onRetry && <button className="btn btn-sm btn-outline btn-error ms-3" onClick={onRetry}>Try again</button>}
  </div>
) : null;
export const Empty = ({ children }) => <div className="text-center text-base-content/60 py-4">{children}</div>;
export const FieldError = ({ msg }) => msg ? <div className="text-sm text-error block">{msg}</div> : null;
export const Spin = () => <span className="loading loading-spinner loading-sm me-2" aria-hidden="true" />;
