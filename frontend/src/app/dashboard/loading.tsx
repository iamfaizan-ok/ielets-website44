export default function DashboardLoading() {
  return (
    <div className="site-container py-4 space-y-4 animate-pulse">
      <div className="h-32 rounded-3xl bg-surface border border-border" />
      <div className="h-48 rounded-3xl bg-surface border border-border" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="h-36 rounded-2xl bg-surface border border-border" />
        <div className="h-36 rounded-2xl bg-surface border border-border" />
        <div className="h-36 rounded-2xl bg-surface border border-border" />
        <div className="h-36 rounded-2xl bg-surface border border-border" />
      </div>
    </div>
  );
}
