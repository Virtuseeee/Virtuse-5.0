// The three CSS cubes from the hub's "What we promise" section (virtuse.com
// homepage), scaled down for cards in the app. Decorative only.

export type CubeVariant = 'purpose' | 'agents' | 'speed'

export function Cube({ variant }: { variant: CubeVariant }) {
  return (
    <div className={`cube-stage var-${variant}`} aria-hidden="true">
      {variant === 'agents' && <><i className="cube-node" /><i className="cube-node" /><i className="cube-node" /><div className="cube-scan" /></>}
      {variant === 'speed' && <div className="cube-veil" />}
      <div className="cube-scene">
        <div className="cube">
          {['front', 'back', 'right', 'left', 'top', 'bottom'].map((f) => <div key={f} className={`cube-face ${f}`} />)}
        </div>
      </div>
    </div>
  )
}
