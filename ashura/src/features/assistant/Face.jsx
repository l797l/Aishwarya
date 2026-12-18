const files = import.meta.glob('../../assets/agent/*.webp', { eager: true, import: 'default' })
const POSES = Object.entries(files).map(([path, src]) => [path.match(/([^/]+)\.webp$/)[1], src])

// كل الأوضاع صور فوق بعض، والمحرك (useFaceAnimation) يبدّل بينها بتلاشي ناعم
export default function Face({ className = '', ...props }) {
  return (
    <div {...props} className={'face ' + className}>
      <div className="fi">{POSES.map(([name, src]) => <img key={name} data-p={name} src={src} alt="" draggable="false" />)}</div>
    </div>
  )
}
