export default function PublicLoading() {
  return (
    <div className="min-h-[75vh] bg-[#FAF9F6] animate-pulse">
      {/* Hero Skeleton */}
      <div className="bg-[#0B192C] py-16 sm:py-24 px-4">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-4">
            <div className="h-6 w-48 rounded-full bg-white/10" />
            <div className="h-12 w-full max-w-md rounded-2xl bg-white/10" />
            <div className="h-12 w-3/4 rounded-2xl bg-white/10" />
            <div className="h-20 w-full max-w-lg rounded-2xl bg-white/10" />
          </div>
          <div className="lg:col-span-6">
            <div className="h-[420px] w-full rounded-3xl bg-white/10" />
          </div>
        </div>
      </div>

      {/* Content Cards Skeleton */}
      <div className="max-w-7xl mx-auto px-4 py-12 grid grid-cols-1 md:grid-cols-3 gap-6">
        {[0, 1, 2].map((idx) => (
          <div
            key={idx}
            className="h-56 rounded-3xl bg-white border border-slate-200 p-6 space-y-4"
          >
            <div className="h-5 w-1/3 rounded-lg bg-slate-200" />
            <div className="h-6 w-3/4 rounded-lg bg-slate-200" />
            <div className="h-16 w-full rounded-xl bg-slate-100" />
          </div>
        ))}
      </div>
    </div>
  );
}
