export default function BlogLoading() {
  return (
    <div className="min-h-screen bg-[#FAF9F6] pb-20 animate-pulse">
      <div className="bg-[#0B192C] py-16 px-4">
        <div className="max-w-4xl mx-auto text-center space-y-4">
          <div className="h-6 w-44 rounded-full bg-white/10 mx-auto" />
          <div className="h-12 w-80 max-w-full rounded-2xl bg-white/10 mx-auto" />
          <div className="h-6 w-96 max-w-full rounded-xl bg-white/10 mx-auto" />
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 -mt-6 space-y-8">
        <div className="h-16 rounded-2xl bg-white border border-slate-200 shadow-xs" />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[0, 1, 2, 3, 4, 5].map((idx) => (
            <div
              key={idx}
              className="bg-white rounded-3xl border border-slate-200 overflow-hidden"
            >
              <div className="h-52 bg-slate-200" />
              <div className="p-5 space-y-3">
                <div className="h-4 w-2/3 rounded bg-slate-200" />
                <div className="h-6 w-full rounded bg-slate-200" />
                <div className="h-14 w-full rounded bg-slate-100" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
