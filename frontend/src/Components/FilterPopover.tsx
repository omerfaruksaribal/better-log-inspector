import { useEffect, useRef, type ReactNode } from 'react';

interface FilterPopoverProps {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
}

/**
 * Positioning/dismiss shell shared by all column filter popovers: renders its
 * children when open and closes on any click outside.
 */
const FilterPopover = ({ open, onClose, children }: FilterPopoverProps) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;

      const clickedInsidePopover = ref.current?.contains(target) ?? false;

      // The datepicker calendar renders into a portal OUTSIDE the popover's
      // DOM subtree — clicks on it must not count as "outside".
      const portalEl = document.getElementById('lv-datepicker-portal');
      const clickedInsidePortal = portalEl?.contains(target) ?? false;

      if (!clickedInsidePopover && !clickedInsidePortal) {
        onClose();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="lv-popover" ref={ref}>
      {children}
    </div>
  );
};

export default FilterPopover;
