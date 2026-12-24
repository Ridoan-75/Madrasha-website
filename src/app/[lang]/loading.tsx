export default function PublicLoading() {
  return (
    <>
      <div aria-hidden className="fixed inset-x-0 top-0 z-[60] h-0.5 overflow-hidden bg-gold-200">
        <div className="h-full w-1/3 animate-[route-progress_1.2s_ease-in-out_infinite] bg-gold-500" />
      </div>
      <div aria-busy="true" aria-label="Loading page" className="container-page py-10 md:py-14">
        <div className="mx-auto max-w-3xl space-y-4 text-center">
          <div className="mx-auto h-3 w-24 animate-pulse rounded-sm bg-sand-200" />
          <div className="mx-auto h-9 w-3/4 animate-pulse rounded-sm bg-sand-200" />
          <div className="mx-auto h-4 w-full max-w-xl animate-pulse rounded-sm bg-sand-100" />
          <div className="mx-auto h-4 w-2/3 max-w-md animate-pulse rounded-sm bg-sand-100" />
        </div>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="min-h-44 animate-pulse rounded-md border border-sand-200 bg-white p-5 shadow-card">
              <div className="h-3 w-24 rounded-sm bg-sand-200" />
              <div className="mt-5 h-5 w-3/4 rounded-sm bg-sand-100" />
              <div className="mt-3 h-3 w-full rounded-sm bg-sand-100" />
              <div className="mt-2 h-3 w-5/6 rounded-sm bg-sand-100" />
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
