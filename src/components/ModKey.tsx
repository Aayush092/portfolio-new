/**
 * A keyboard shortcut such as "Ctrl K", shown as "⌘K" on Apple devices. Both forms are in the page
 * and globals.css shows the right one, using the `apple` class the boot script sets before the
 * first paint, so the label never flips while the page loads.
 */
export function ModKey({ k, style }: { k: string; style?: React.CSSProperties }) {
  return (
    <kbd style={style}>
      <span>
        <span className="mod-apple">⌘</span>
        <span className="mod-other">Ctrl </span>
        {k}
      </span>
    </kbd>
  );
}
