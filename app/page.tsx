import { Workflow } from '@/components/Workflow';

export default function Page() {
  const aiEnabled = Boolean(process.env.ANTHROPIC_API_KEY);

  return (
    <main className="shell">
      <header className="masthead">
        <h1>SlipMind · AI Records Demo</h1>
        <span className="tag">{aiEnabled ? 'AI extraction: on' : 'Offline fallback mode'}</span>
      </header>

      <p className="lede">
        A pre-accounting memory layer for sole traders. Turn messy receipts, invoices and forwarded
        emails into structured records you can review, correct, and export for an accountant — with
        a human in the loop before anything is saved.
      </p>

      <div className="flow">
        <span>Capture</span>
        <span>Extract</span>
        <span>Classify</span>
        <span>Review</span>
        <span>Save</span>
        <span>Export</span>
      </div>

      <Workflow />

      <p className="footer">
        Portfolio demo. Example data only — no real customers, merchants, or accountants. With no API
        key configured, extraction uses a deterministic offline parser so the whole flow works with
        zero setup.
      </p>
    </main>
  );
}
