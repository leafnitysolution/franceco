export default function AdminDashboardLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="space-y-2">
          <div className="h-8 w-64 rounded-xl bg-slate-200" />
          <div className="h-4 w-96 max-w-full rounded-lg bg-slate-100" />
        </div>
        <div className="h-10 w-36 rounded-2xl bg-slate-200" />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="h-24 rounded-2xl bg-white border border-slate-200 p-4 space-y-2"
          >
            <div className="h-3 w-24 rounded bg-slate-200" />
            <div className="h-7 w-16 rounded bg-slate-300" />
          </div>
        ))}
      </div>

      <div className="rounded-3xl bg-white border border-slate-200 p-6 space-y-4">
        <div className="h-10 w-full rounded-2xl bg-slate-100" />
        {[0, 1, 2, 3, 4].map((row) => (
          <div key={row} className="h-14 w-full rounded-2xl bg-slate-50" />
        ))}
      </div>
    </div>
  );
}
