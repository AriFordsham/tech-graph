/* Tech Graph — machine-type key (bottom left).

Shows the two machine colours used on the graph so the reader can tell
interpret machines from translate machines at a glance.
*/

export default function Key() {
  return (
    <div className="key">
      <div className="key-title">Machine types</div>
      <div className="key-row">
        <span className="key-swatch key-swatch--interpret" />{' '}
        interpret
      </div>
      <div className="key-row">
        <span className="key-swatch key-swatch--translate" />{' '}
        translate
      </div>
    </div>
  );
}
