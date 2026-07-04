import "./ToastStack.css";

export function ToastStack({ toasts }) {
  if (toasts.length === 0) return null;

  return (
    <div className="bc-toast-stack">
      {toasts.map((toast) => (
        <div className="bc-toast" key={toast.id}>
          <span className="bc-toast-dot" style={{ background: toast.color }} />
          <span><strong>{toast.name}</strong> claimed a block!</span>
        </div>
      ))}
    </div>
  );
}
