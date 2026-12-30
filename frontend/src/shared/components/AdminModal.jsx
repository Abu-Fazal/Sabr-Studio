import { createPortal } from 'react-dom';

/**
 * Portal-backed modal container for admin dialogs.
 *
 * Rendering into document.body keeps fixed overlays outside <main> and outside
 * vertical-spacing wrappers (like `space-y-8`, which would otherwise add a
 * 2rem top margin to a `fixed inset-0` overlay and visually offset the backdrop).
 */
export const AdminModal = ({
  open = false,
  maxWidth = 'max-w-lg',
  children,
}) => {
  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
    >
      <div
        className={`bg-white border border-border rounded-md p-6 sm:p-8 ${maxWidth} w-full space-y-6 max-h-[90vh] overflow-y-auto overscroll-contain shadow-xl`}
        data-lenis-prevent
      >
        {children}
      </div>
    </div>,
    document.body
  );
};

export default AdminModal;
