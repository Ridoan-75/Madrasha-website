export default function AdminLoading() {
  return (
    <>
      <div
        aria-hidden
        className="fixed inset-x-0 top-0 z-[60] h-0.5 overflow-hidden bg-gold-200"
      >
        <div className="h-full w-1/3 animate-[route-progress_1.2s_ease-in-out_infinite] bg-gold-500" />
      </div>
      <main className="container-page py-6 lg:py-8" aria-busy="true" aria-label="Loading page">
        <div className="mb-6 space-y-2">
          <div className="h-7 w-56 animate-pulse rounded-sm bg-sand-200" />
          <div className="h-4 w-80 max-w-full animate-pulse rounded-sm bg-sand-100" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="h-28 animate-pulse rounded-md border border-sand-200 bg-white p-4 shadow-card">
              <div className="h-3 w-24 rounded-sm bg-sand-200" />
              <div className="mt-5 h-8 w-20 rounded-sm bg-sand-100" />
            </div>
          ))}
        </div>
        <div className="mt-6 h-64 animate-pulse rounded-md border border-sand-200 bg-white p-5 shadow-card">
          <div className="h-4 w-32 rounded-sm bg-sand-200" />
          <div className="mt-6 space-y-3">
            <div className="h-10 rounded-sm bg-sand-50" />
            <div className="h-10 rounded-sm bg-sand-50" />
            <div className="h-10 rounded-sm bg-sand-50" />
          </div>
        </div>
      </main>
    </>
  );
}
