import { useId } from "react";
import { X } from "lucide-react";
import "./Dialog.css";

export default function Dialog({ ref, title, children, onClose, className }) {
  const heading = useId();
  return (
    <dialog
      ref={ref}
      className={className}
      aria-labelledby={heading}
      onClose={onClose}
      onToggle={event => {
        if (event.target === event.currentTarget && event.currentTarget.open) {
          event.currentTarget.scrollTop = 0;
        }
      }}
      onClick={event => {
        if (event.target === event.currentTarget) ref.current.close();
      }}
    >
      <div className="dialog-body">
        <header>
          <h2 id={heading}>{title}</h2>
          <form method="dialog">
            <button className="icon-button" aria-label="Close"><X /></button>
          </form>
        </header>
        {children}
      </div>
    </dialog>
  );
}
