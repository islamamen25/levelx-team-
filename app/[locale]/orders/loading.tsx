/** Shown while the session and the orders are read; both happen on every visit. */
export default function OrdersLoading() {
  return (
    <div className="min-h-screen bg-white pt-[6.5rem]" aria-busy="true">
      <div className="container-px mx-auto animate-pulse py-8 md:py-12">
        <div className="max-w-3xl">
          <div className="h-9 w-40 rounded bg-bg-card-alt" />
          <div className="mt-8 space-y-4">
            {[0, 1, 2].map((i) => <div key={i} className="h-28 rounded-2xl bg-bg-card" />)}
          </div>
        </div>
      </div>
    </div>
  );
}
