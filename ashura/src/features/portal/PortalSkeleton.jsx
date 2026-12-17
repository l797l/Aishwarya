import Skeleton from 'react-loading-skeleton'

export default function PortalSkeleton({ label }) {
  return (
    <section aria-busy="true" aria-label={label}>
      <Skeleton height={230} borderRadius={14} />
      <div className="two">{[0, 1].map((i) => <div className="card" key={i}><Skeleton width="40%" /><Skeleton height={30} width="60%" /><Skeleton /></div>)}</div>
      <div className="card gap"><Skeleton width="30%" /><Skeleton height={36} count={3} /></div>
    </section>
  )
}
